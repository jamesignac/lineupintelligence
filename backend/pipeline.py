"""Resumable NBA live-feed ingestion. Run: python -m backend.pipeline --help."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
import hashlib
import json
import logging
from pathlib import Path
import re
import threading
import time
from zoneinfo import ZoneInfo

from nba_api.stats.endpoints import leaguegamefinder
from pbpstats.data_loader.live.enhanced_pbp.file import LiveEnhancedPbpFileLoader
from pbpstats.data_loader.live.possessions.loader import LivePossessionLoader
from types import SimpleNamespace
from filelock import FileLock, Timeout
from pbpstats.resources.enhanced_pbp import FieldGoal, FreeThrow, Rebound, Turnover
from pbpstats.resources.enhanced_pbp.start_of_period import InvalidNumberOfStartersException
import requests
from sqlalchemy import delete, select

from backend.config import DATA_DIR, HISTORY_START_SEASON, TIMEZONE
from backend.feed_recovery import normalized_coordinates, normalize_cached_overrides, recover_period_starters
from backend.db import Game, ImportRun, Inventory, Player, PlayerBox, SessionLocal, Shot, UnitPeriod, init_db, utcnow

log = logging.getLogger("lineup.pipeline")
REFRESH_LOCK = threading.Lock()
GAME_ID = re.compile(r"^00[24]\d{7}$")
DERIVED_SOURCE = "NBA live feed / pbpstats; facts-v3"


class CompatibleLiveFileLoader(LiveEnhancedPbpFileLoader):
    """Normalize omitted system actors, preserving the archived source unchanged."""
    def load_data(self, game_id):
        payload = super().load_data(game_id)
        # Edited live feeds can place a rebound before its shot in array order.
        # Use the feed's explicit order, not a guessed reordering by description.
        payload["game"]["actions"].sort(key=lambda a:(int(a["period"]),float(a["orderNumber"])))
        # Administrative Game End records and milestone memos after the final
        # Period End carry possession=0. They must not become possessions.
        actions = payload['game']['actions']
        period_ends = [i for i, a in enumerate(actions) if a.get('actionType') == 'period' and a.get('subType') == 'end']
        if not period_ends:
            raise ValueError(f'Missing final period-end event for {game_id}')
        payload['game']['actions'] = actions[:period_ends[-1] + 1]
        for action in payload["game"]["actions"]:
            if action.get("personId") is None:
                if action.get("actionType") in {"2pt", "3pt", "freethrow", "substitution"}:
                    raise ValueError(f"Missing player identity for basketball event {action.get('actionNumber')}")
                action["personId"] = 0
            if action.get("qualifiers") is None:
                action["qualifiers"] = []
            if not action.get("subType"):
                action["subType"] = "unknown"
        self.actions_by_id={int(a["actionNumber"]):a for a in payload["game"]["actions"]}
        return payload


def current_season():
    now = datetime.now(ZoneInfo(TIMEZONE))
    year = now.year if now.month >= 10 else now.year - 1
    return f"{year}-{str(year + 1)[-2:]}"


def duration(value):
    match = re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?", value or "")
    if not match:
        return 0.0
    h, m, s = (float(v or 0) for v in match.groups())
    return h * 3600 + m * 60 + s


def fetch_json(url, target: Path, refresh=False):
    if target.exists() and not refresh:
        return json.loads(target.read_text(encoding="utf-8"))
    error = None
    for attempt in range(3):
        try:
            response = requests.get(url, timeout=(10, 25), headers={"User-Agent": "LineupIntelligence/0.1 (basketball research)"})
            response.raise_for_status()
            payload = response.json()
            target.parent.mkdir(parents=True, exist_ok=True)
            temporary = target.with_suffix(".tmp")
            temporary.write_text(json.dumps(payload), encoding="utf-8")
            temporary.replace(target)
            target.with_suffix(".manifest.json").write_text(json.dumps({
                "source": url, "fetched": utcnow(), "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
                "parser": "pbpstats-1.3.11", "schema": 1}), encoding="utf-8")
            return payload
        except (requests.RequestException, ValueError) as exc:
            error = exc
            if attempt < 2:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"NBA feed unavailable after three attempts: {url}") from error


def discover_games(season, season_type):
    data = leaguegamefinder.LeagueGameFinder(
        season_nullable=season, season_type_nullable=season_type,
        league_id_nullable="00", timeout=30).get_normalized_dict()["LeagueGameFinderResults"]
    games = {str(row["GAME_ID"]): row["GAME_DATE"] for row in data
             if row.get("WL") in ("W", "L") and row.get("PTS") is not None}
    with SessionLocal.begin() as db:
        previous = db.get(Inventory, (season, season_type))
        if previous and previous.game_ids and not games:
            raise ValueError(f"Incomplete NBA game list for {season} {season_type}")
        db.merge(Inventory(season=season, season_type=season_type, game_ids=sorted(games), updated=utcnow()))
    return games


def parse_game(game_id, box, cache, recover_starters=False):
    """Aggregate validated event-time units; use pbpstats base stats for possession allocation."""
    normalize_cached_overrides(game_id,cache)
    source = SimpleNamespace(file_directory=str(cache), enhanced_pbp_source_loader=CompatibleLiveFileLoader(str(cache)))
    recovered=set()
    while True:
        try:
            parsed = LivePossessionLoader(game_id, source)
            break
        except InvalidNumberOfStartersException as exc:
            match=re.search(r"Period:\s*(\d+)",str(exc))
            if not recover_starters or not match or int(match[1]) in recovered:
                raise
            period=int(match[1])
            recover_period_starters(game_id,period,cache)
            recovered.add(period)
    stats = defaultdict(lambda: defaultdict(float))
    shots = []
    expected_teams = {box["homeTeam"]["teamId"], box["awayTeam"]["teamId"]}

    def add(team, players, period, key, value):
        if len(players) != 5 or len(set(players)) != 5:
            raise ValueError(f"Invalid on-court unit in {game_id}, period {period}")
        stats[(int(team), tuple(sorted(map(int, players))), period)][key] += value

    for possession in parsed.items:
        for e in possession.events:
            units = e.current_players
            period = int(e.period)
            # pbpstats repeats base stats for all five players. Deduplicate each team's unit.
            seen = set()
            for entry in e.base_stats:
                key = entry["stat_key"]
                mapping = {"SecondsPlayedOff": "seconds", "SecondsPlayedDef": "seconds", "OffPoss": "off_poss", "DefPoss": "def_poss"}
                if key not in mapping:
                    continue
                identity = (entry["team_id"], entry["lineup_id"], key)
                if identity in seen:
                    continue
                seen.add(identity)
                players = list(map(int, entry["lineup_id"].split("-")))
                add(entry["team_id"], players, period, mapping[key], float(entry["stat_value"]))
            team = getattr(e, "team_id", 0)
            if team not in expected_teams:
                continue
            other = next(t for t in expected_teams if t != team)
            if isinstance(e, (FieldGoal, FreeThrow)):
                points = (e.shot_value if isinstance(e, FieldGoal) else 1) if e.is_made else 0
                add(team, units[team], period, "points", points)
                add(other, units[other], period, "opp_points", points)
                if isinstance(e, FieldGoal):
                    x,y=normalized_coordinates(source.enhanced_pbp_source_loader.actions_by_id[int(e.event_num)])
                    add(team, units[team], period, "fga", 1)
                    add(team, units[team], period, "fgm", int(e.is_made))
                    if e.shot_value == 3:
                        add(team, units[team], period, "three_a", 1)
                        add(team, units[team], period, "three_m", int(e.is_made))
                    shots.append(dict(game_id=game_id, event_id=int(e.event_num), team_id=team,
                                      player_id=int(e.player1_id), period=period, clock=e.clock,
                                      players=sorted(map(int, units[team])), made=int(e.is_made), value=e.shot_value,
                                      x=x, y=y, description=e.description))
                else:
                    add(team, units[team], period, "fta", 1)
                    add(team, units[team], period, "ftm", int(e.is_made))
            elif isinstance(e, Turnover) and not e.is_no_turnover:
                add(team, units[team], period, "tov", 1)
            elif isinstance(e, Rebound) and e.is_real_rebound:
                if e.oreb:
                    add(team, units[team], period, "orb", 1)
                    add(other, units[other], period, "opp_orb", 1)
                else:
                    add(other, units[other], period, "opp_drb", 1)
                    add(team, units[team], period, "drb", 1)

    for values in stats.values():
        # Explicit zeros distinguish rebuilt facts from archives lacking these counters.
        values.setdefault("drb", 0)
        values.setdefault("opp_orb", 0)

    home, away = box['homeTeam']['teamId'], box['awayTeam']['teamId']
    for offense, defense in ((home, away), (away, home)):
        off = sum(s.get('off_poss', 0) for (team, _, _), s in stats.items() if team == offense)
        opponent_def = sum(s.get('def_poss', 0) for (team, _, _), s in stats.items() if team == defense)
        if off != opponent_def:
            raise ValueError(f'Possession mismatch for {game_id}: {off} offense vs {opponent_def} opponent defense')

    for team_name in ("homeTeam", "awayTeam"):
        team = box[team_name]
        total = {k: sum(s.get(k, 0) for (tid, _, _), s in stats.items() if tid == team["teamId"])
                 for k in ("points", "fga", "seconds")}
        expected_seconds = 2880 + max(0, int(box["period"]) - 4) * 300
        if total["points"] != team["score"]:
            raise ValueError(f"Score mismatch for {game_id} {team['teamTricode']}: {total['points']} vs {team['score']}")
        if total["fga"] != team["statistics"]["fieldGoalsAttempted"]:
            raise ValueError(f"Shot-count mismatch for {game_id} {team['teamTricode']}")
        if abs(total["seconds"] - expected_seconds) > 2:
            raise ValueError(f"Clock mismatch for {game_id}: {total['seconds']} vs {expected_seconds}")
        for player in team['players']:
            if player.get('played')!='1':continue
            actual=sum(s.get('seconds',0) for (tid,ids,_),s in stats.items() if tid==team['teamId'] and player['personId'] in ids)
            expected=duration(player['statistics'].get('minutes',''))
            # Event clocks have lower precision than the hundredths in boxscores.
            if abs(actual-expected)>3:
                raise ValueError(f"Player minute mismatch for {game_id} player {player['personId']}: {actual:.2f} vs {expected:.2f} seconds")
    return stats, shots


def ingest_game(game_id, season, season_type="Regular Season", refresh=False):
    if not GAME_ID.fullmatch(game_id):
        raise ValueError("Invalid NBA game ID")
    start_year=2000+int(game_id[3:5])
    expected_season=f"{start_year}-{str(start_year+1)[-2:]}"
    expected_type="Playoffs" if game_id[2]=="4" else "Regular Season"
    if season!=expected_season or season_type!=expected_type:
        raise ValueError("Game ID does not match the requested season and season type")
    cache = DATA_DIR / "pbpstats"
    for folder in ("pbp", "game_details", "overrides"):
        (cache / folder).mkdir(parents=True, exist_ok=True)
    base = "https://nba-prod-us-east-1-mediaops-stats.s3.amazonaws.com/NBA/liveData"
    box = fetch_json(f"{base}/boxscore/boxscore_{game_id}.json", cache / "game_details" / f"live_{game_id}.json", refresh)["game"]
    if box.get("gameStatus") != 3:
        raise ValueError(f"Game {game_id} is not final")
    if str(box.get("gameId")) != game_id:
        raise ValueError("Feed returned a different game ID")
    fetch_json(f"{base}/playbyplay/playbyplay_{game_id}.json", cache / "pbp" / f"live_{game_id}.json", refresh)
    try:
        units, shots = parse_game(game_id, box, cache, recover_starters=True)
    except (ValueError, AttributeError, InvalidNumberOfStartersException) as exc:
        raise InvalidGameFeed(str(exc)) from exc
    # Validation happens before replacing any published records. Each game is one transaction.
    with SessionLocal.begin() as db:
        for model in (UnitPeriod, Shot, PlayerBox):
            db.execute(delete(model).where(model.game_id == game_id))
        db.merge(Game(id=game_id, season=season, season_type=season_type, date=box["gameEt"][:10],
                      home_team=box["homeTeam"]["teamId"], away_team=box["awayTeam"]["teamId"],
                      home_score=box["homeTeam"]["score"], away_score=box["awayTeam"]["score"], updated=utcnow(), source=DERIVED_SOURCE))
        db.flush()
        for team_name in ("homeTeam", "awayTeam"):
            team = box[team_name]
            for p in team["players"]:
                existing_player=db.get(Player,p["personId"])
                db.merge(Player(id=p["personId"], name=p["name"], position=p.get("position") or (existing_player.position if existing_player else ""), jersey=p.get("jerseyNum", "")))
                if p.get("played") == "1":
                    db.flush()
                    db.add(PlayerBox(game_id=game_id, player_id=p["personId"], team_id=team["teamId"], stats={
                        **p["statistics"], "seconds": duration(p["statistics"].get("minutes", ""))}))
        for (team, players, period), values in units.items():
            db.add(UnitPeriod(game_id=game_id, team_id=team, period=period, unit_key="-".join(map(str, players)), players=list(players), stats=dict(values)))
        db.add_all(Shot(**s) for s in shots)
    log.info("Imported %s: %s units, %s shots", game_id, len(units), len(shots))
    return {"game_id": game_id, "units": len(units), "shots": len(shots)}


class InvalidGameFeed(ValueError):
    """A final game could not be reconciled with its play-by-play."""


def sync_season(season=None, season_type="Regular Season", limit=None, workers=2, recent=False, force=False,
                game_ids=None, *, checked_since=None, progress=None):
    init_db()
    if not REFRESH_LOCK.acquire(blocking=False):
        raise RuntimeError("Another import is already running in this process")
    disk_lock = FileLock(DATA_DIR / "refresh.lock", timeout=0)
    try:
        disk_lock.acquire()
    except Timeout:
        REFRESH_LOCK.release()
        raise RuntimeError("Another import is already running; no second job was started")
    run_id = None
    started = utcnow()
    try:
        season = season or current_season()
        inventory = discover_games(season, season_type) if game_ids is None else {g: "" for g in game_ids}
        cutoff = (datetime.now(ZoneInfo(TIMEZONE)).date() - timedelta(days=7)).isoformat()
        with SessionLocal() as db:
            existing = {g.id: g for g in db.scalars(select(Game).where(
                Game.season == season, Game.season_type == season_type))}
            held_out = set()
            if checked_since:
                # Discovery alone doesn't mean an import finished. Only skip games
                # that were published or rejected for validation in this window.
                failures = db.scalars(select(ImportRun.errors).where(
                    ImportRun.season == season, ImportRun.status == "partial",
                    ImportRun.started >= checked_since))
                held_out = {e["game_id"] for errors in failures for e in errors
                            if e.get("game_id") and e.get("validation")}

        def needs_import(gid):
            game = existing.get(gid)
            if force:
                return True
            if game and game.source != DERIVED_SOURCE:
                return True
            if gid in held_out:
                return False
            if not game:
                return True
            return recent and inventory[gid] >= cutoff and (
                not checked_since or game.updated < checked_since)

        ordered = sorted(inventory, key=lambda g: (inventory[g], g), reverse=recent)
        pending = [g for g in ordered if needs_import(g)]
        if limit is not None:
            pending = pending[:limit]
        if checked_since and not pending:
            return {"imported": 0, "failed": 0, "expected": len(inventory), "status": "unchanged"}
        with SessionLocal.begin() as db:
            run = ImportRun(season=season, started=started, expected=len(inventory))
            db.add(run)
            db.flush()
            run_id = run.id
        imported, errors = 0, []
        if progress:
            progress(0, len(pending))
        with ThreadPoolExecutor(max_workers=workers) as pool:
            # Missing games may already have a rejected cached feed. Fetch it again
            # during refreshes so a later provider correction can actually be seen.
            futures = {pool.submit(ingest_game, g, season, season_type,
                                   force or (recent and (g not in existing or inventory[g] >= cutoff))): g for g in pending}
            for future in as_completed(futures):
                gid = futures[future]
                try:
                    future.result()
                    imported += 1
                except Exception as exc:
                    log.exception("Import failed for %s", gid)
                    errors.append({"game_id": gid, "message": str(exc)[:300],
                                   "validation": isinstance(exc, InvalidGameFeed)})
                with SessionLocal.begin() as db:
                    run = db.get(ImportRun, run_id)
                    run.imported, run.expected, run.errors = imported, len(inventory), list(errors)
                if progress:
                    progress(imported + len(errors), len(pending))
        status = "partial" if errors else "complete"
        with SessionLocal.begin() as db:
            run = db.get(ImportRun, run_id)
            run.status, run.finished = status, utcnow()
            run.expected = len(inventory)
        return {"imported": imported, "failed": len(errors), "expected": len(inventory), "status": status}
    except Exception as exc:
        with SessionLocal.begin() as db:
            run = db.get(ImportRun, run_id) if run_id else ImportRun(season=season, started=started)
            run.status, run.finished, run.errors = "failed", utcnow(), [{"message": str(exc)[:300]}]
            db.add(run)
        raise
    finally:
        disk_lock.release()
        REFRESH_LOCK.release()


def sync_history(start_season=HISTORY_START_SEASON, workers=2, recent=True, limit=None):
    if not re.fullmatch(r"20\d{2}-\d{2}",start_season):
        raise ValueError("History start must look like 2024-25")
    start_year=int(start_season[:4])
    end_year=int(current_season()[:4])
    if start_year>end_year or start_season[-2:]!=str(start_year+1)[-2:]:
        raise ValueError("Invalid history start season")
    runs=[]
    for year in range(start_year,end_year+1):
        season=f"{year}-{str(year+1)[-2:]}"
        for kind in ("Regular Season","Playoffs"):
            try:
                result=sync_season(season,kind,workers=workers,recent=recent,limit=limit)
                runs.append({"season":season,"season_type":kind,**result})
            except Exception as exc:
                log.exception("History refresh failed for %s %s",season,kind)
                runs.append({"season":season,"season_type":kind,"imported":0,"failed":1,"status":"failed","message":str(exc)[:300]})
    return {"imported":sum(r['imported'] for r in runs),"failed":sum(r['failed'] for r in runs),
            "status":"partial" if any(r['failed'] for r in runs) else "complete","runs":runs}


def main():
    parser = argparse.ArgumentParser(description="Import validated NBA games into LineupIntelligence")
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--season",default=None)
    mode.add_argument("--history",action="store_true",help="Fill every season from the configured history start through the current season")
    mode.add_argument("--repair-locations",action="store_true",help="Recover missing stored shot coordinates from cached source fields")
    parser.add_argument("--history-start",default=HISTORY_START_SEASON)
    parser.add_argument("--type", choices=["Regular Season", "Playoffs"], default="Regular Season")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--workers", type=int, choices=range(1, 5), default=2)
    parser.add_argument("--recent", action="store_true", help="Refresh recent corrections and prioritize latest games")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--games", nargs="+", help="Import specific game IDs without schedule discovery")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if args.history and (args.games or args.force):
        parser.error("Use a specific season for --games or --force")
    if args.repair_locations:
        from backend.maintenance import repair_shot_locations
        result=repair_shot_locations()
    else:
        result = sync_history(args.history_start,args.workers,args.recent,args.limit) if args.history else sync_season(args.season, args.type, args.limit, args.workers, args.recent, args.force, args.games)
    print(json.dumps(result))
    if result["failed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
