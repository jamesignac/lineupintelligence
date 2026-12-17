from collections import defaultdict
from functools import lru_cache
from threading import RLock

from nba_api.stats.static import teams
from sqlalchemy import case, func, or_, select

from backend.analytics import add_percentiles, combine_units, calculate_metrics
from backend.db import Game, Inventory, Player, PlayerBox, SessionLocal, Shot, UnitPeriod

TEAMS = {t["id"]: {"id":t["id"], "name":t["full_name"], "abbreviation":t["abbreviation"], "city":t["city"]} for t in teams.get_teams()}
AGGREGATE_LOCK = RLock()


def revision(season=None):
    with SessionLocal() as db:
        statement=select(func.max(Game.updated))
        if season:
            statement=statement.where(Game.season==season)
        return db.scalar(statement) or "empty"


def dataset_revision(season):
    with SessionLocal() as db:
        count,updated=db.execute(select(func.count(),func.max(Game.updated)).where(Game.season==season)).one()
        return f'{count}:{updated or "empty"}'


def game_scope(statement, scope):
    return _filter_games(statement, scope.season, scope.season_type,
                         scope.from_date, scope.to_date, scope.selected_games)


def _filter_games(statement, season, season_type, from_date, to_date, game_ids):
    statement = statement.where(Game.season == season, Game.season_type == season_type)
    if from_date:
        statement = statement.where(Game.date >= from_date.isoformat())
    if to_date:
        statement = statement.where(Game.date <= to_date.isoformat())
    if game_ids:
        statement = statement.where(Game.id.in_(game_ids))
    return statement


def _filter_period(query, column, period):
    if period == 0:
        return query
    return query.where(column >= 5 if period == 5 else column == period)


@lru_cache(maxsize=32)
def _unit_data(season, season_type, period, from_date, to_date, game_ids, size, data_revision):
    with SessionLocal() as db:
        query = _filter_games(select(UnitPeriod).join(Game), season, season_type, from_date, to_date, game_ids)
        query = _filter_period(query, UnitPeriod.period, period)
        records = [dict(game_id=r.game_id,team_id=r.team_id,players=r.players,stats=r.stats) for r in db.scalars(query)]
    return combine_units(records, size)


def _unit_pool(scope, size):
    with AGGREGATE_LOCK:
        return _unit_data(scope.season, scope.season_type, scope.period, scope.from_date,
                           scope.to_date, scope.selected_games, size, dataset_revision(scope.season))


def _with_names(units):
    with SessionLocal() as db:
        names = {p.id:p.name for p in db.scalars(select(Player))}
    return [{**u,"players":[{"id":p,"name":names.get(p,str(p))} for p in u["player_ids"]],
             "team":TEAMS.get(u["team_id"],{"abbreviation":"NBA","name":"NBA team","id":u["team_id"]})}
            for u in units]


def all_units(scope, size, minimum):
    return _with_names(add_percentiles(_unit_pool(scope, size), minimum))


def roster(scope, team_id):
    # Team membership belongs to the season, even if a date filter has no appearances.
    membership_scope = scope.model_copy(update={"from_date":None,"to_date":None,"game_ids":""})
    with SessionLocal() as db:
        query = game_scope(select(Player,PlayerBox,Game.date).join(PlayerBox,Player.id == PlayerBox.player_id).join(Game),membership_scope)
        query = query.where(PlayerBox.team_id == team_id)
        from_date = scope.from_date.isoformat() if scope.from_date else ""
        to_date = scope.to_date.isoformat() if scope.to_date else "9999-12-31"
        game_ids = set(scope.selected_games)
        result = {}
        for p,box,game_date in db.execute(query):
            row = result.setdefault(p.id,{"id":p.id,"name":p.name,"position":p.position,"jersey":p.jersey,"seconds":0,"games":0})
            if from_date <= game_date <= to_date and (not game_ids or box.game_id in game_ids):
                row["seconds"] += box.stats.get("seconds",0)
                row["games"] += 1
        return sorted(result.values(),key=lambda p:p["seconds"],reverse=True)


def team_games(scope, team_id):
    scope = scope.model_copy(update={"game_ids": ""})
    query = game_scope(select(Game), scope).where(or_(Game.home_team == team_id, Game.away_team == team_id))
    games = []
    with SessionLocal() as db:
        for game in db.scalars(query.order_by(Game.date.desc(), Game.id.desc())):
            home = team_id == game.home_team
            opponent = game.away_team if home else game.home_team
            games.append({
                "id": game.id, "date": game.date, "home": home,
                "opponent": TEAMS.get(opponent, {"id": opponent, "abbreviation": "NBA", "name": "NBA team"}),
                "points": game.home_score if home else game.away_score,
                "opp_points": game.away_score if home else game.home_score,
            })
    return games


def _matches(players, required, excluded):
    return required.issubset(players) and excluded.isdisjoint(players)


def _team_totals(scope, team_id, required, excluded):
    query = game_scope(select(UnitPeriod).join(Game).where(UnitPeriod.team_id == team_id), scope)
    query = _filter_period(query, UnitPeriod.period, scope.period)
    with SessionLocal() as db:
        # Roll up each team-period row exactly once using the lineup metric formulas.
        records = (dict(game_id=row.game_id, team_id=team_id, players=(), stats=row.stats)
                   for row in db.scalars(query) if _matches(row.players, required, excluded))
        units = combine_units(records, 0)
    return units[0] if units else None


def team_metrics(scope, team_id):
    metrics = _team_totals(scope, team_id, set(), set())
    if metrics is None:
        return None
    return {key: value for key, value in metrics.items() if key not in {"key", "team_id", "player_ids", "raw"}}


def wowy_units(scope, team_id, required, excluded, minimum):
    # Keep the WITH peer pool fixed. Do not insert this aggregate into it.
    peers = _unit_pool(scope, len(required) + len(excluded))
    total = _team_totals(scope, team_id, required, excluded)
    if total is None:
        return None, [], sum(min(u["off_poss"], u["def_poss"]) >= minimum for u in peers)
    on = "-".join(map(str, sorted(required)))
    off = "-".join(map(str, sorted(excluded)))
    total.update(key=f"{team_id}:{on}:without:{off}", player_ids=sorted(required), without_ids=sorted(excluded))
    unit = add_percentiles([total], minimum, reference=peers)[0]

    # Only complete fives guarantee the excluded players never shared these minutes.
    fives = _unit_pool(scope, 5)
    eligible = (u for u in fives if u["team_id"] == team_id
                and _matches(u["player_ids"], required, excluded))
    related = sorted(eligible, key=lambda u: u["minutes"], reverse=True)[:6]
    ranked = add_percentiles(related, minimum, reference=fives)
    unit, *related = _with_names([unit, *ranked])
    return unit, related, unit["peer_count"]


def shot_data(scope, team_id=None, player_ids=None, shooter=None, *, excluded=frozenset()):
    selected = set(player_ids or [])

    with SessionLocal() as db:
        query = game_scope(select(Shot).join(Game),scope)
        if team_id:
            query = query.where(Shot.team_id == team_id)
        if shooter:
            query = query.where(Shot.player_id == shooter)
        if selected:
            query = query.where(Shot.player_id.in_(selected))
        query = _filter_period(query, Shot.period, scope.period)
        shots = [{"id":f"{s.game_id}:{s.event_id}","game_id":s.game_id,"player_id":s.player_id,"period":s.period,
                  "made":bool(s.made),"value":s.value,"x":s.x,"y":s.y,"description":s.description}
                 for s in db.scalars(query) if s.player_id not in excluded and _matches(s.players, selected, excluded)]
        shooters = {}
        if team_id and not shooter:
            shooter_ids = selected or {s["player_id"] for s in shots}
            if shooter_ids:
                names = dict(db.execute(select(Player.id, Player.name).where(Player.id.in_(shooter_ids))).all())
                shooters = {pid: names.get(pid, str(pid)) for pid in shooter_ids}
    zones = defaultdict(lambda:{"attempts":0,"made":0})
    for s in shots:
        distance = ((s["x"] or 0)**2+(s["y"] or 0)**2)**.5 / 10
        zone = "No location" if s["x"] is None or s["y"] is None else "Three-point" if s["value"] == 3 else "At the rim" if distance <= 4 else "Mid-range"
        zones[zone]["attempts"] += 1
        zones[zone]["made"] += int(s["made"])
    return {"shots":shots,"shooters":shooters,"zones":[{"name":k,**v,"pct":round(100*v["made"]/v["attempts"],1)} for k,v in zones.items()],
            "attempts":len(shots),"made":sum(s["made"] for s in shots),
            "missing_locations":sum(s["x"] is None or s["y"] is None for s in shots),
            "located_attempts":sum(s["x"] is not None and s["y"] is not None for s in shots),
            "beyond_half_court":sum(s["y"] is not None and s["y"]>417.5 for s in shots)}


def player_detail(player_id, scope, team_id=None):
    with SessionLocal() as db:
        p = db.get(Player,player_id)
        if p is None:
            return None
        query = game_scope(select(PlayerBox).join(Game),scope).where(PlayerBox.player_id == player_id)
        if team_id:
            query = query.where(PlayerBox.team_id == team_id)
        boxes = list(db.scalars(query))
        total = defaultdict(float)
        for b in boxes:
            for key,value in b.stats.items():
                if isinstance(value,(float,int)):
                    total[key] += value
        n = len(boxes)
        stats = {"games":n,"ppg":round(total["points"]/n,1) if n else None,
                 "rpg":round(total["reboundsTotal"]/n,1) if n else None,"apg":round(total["assists"]/n,1) if n else None,
                 "mpg":round(total["seconds"]/60/n,1) if n else None,
                 "fg_pct":round(100*total["fieldGoalsMade"]/total["fieldGoalsAttempted"],1) if total["fieldGoalsAttempted"] else None,
                 "three_pct":round(100*total["threePointersMade"]/total["threePointersAttempted"],1) if total["threePointersAttempted"] else None}
        result = {"id":p.id,"name":p.name,"position":p.position,"jersey":p.jersey,"teams":[TEAMS[t] for t in set(b.team_id for b in boxes) if t in TEAMS],"stats":stats}
    result["shooting"] = shot_data(scope,team_id=team_id,shooter=player_id)
    return result


def coverage():
    with SessionLocal() as db:
        inventories = {(i.season,i.season_type):len(i.game_ids) for i in db.scalars(select(Inventory))}
        rows = db.execute(select(Game.season,Game.season_type,func.count(),func.min(Game.date),func.max(Game.date)).group_by(Game.season,Game.season_type))
        published={(s,t):(n,a,b) for s,t,n,a,b in rows}
        shot_counts={(s,t):(n,missing) for s,t,n,missing in db.execute(
            select(Game.season,Game.season_type,func.count(),func.sum(case((or_(Shot.x==None,Shot.y==None),1),else_=0)))
            .join(Shot).group_by(Game.season,Game.season_type))}
        result=[]
        for s,t in sorted(set(inventories)|set(published)):
            n,a,b=published.get((s,t),(0,None,None))
            expected=inventories.get((s,t))
            complete=expected is not None and n==expected
            attempts,missing_locations=shot_counts.get((s,t),(0,0))
            result.append({"season":s,"season_type":t,"games":n,"expected":expected,"from_date":a,"through_date":b,
                           "shot_attempts":attempts,"located_shots":attempts-missing_locations,
                           "missing_games":max(0,expected-n) if expected is not None else None,
                           "status":"complete" if complete else "not_imported" if n==0 else "partial","complete":complete})
        return result
