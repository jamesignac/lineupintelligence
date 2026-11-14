"""Conservative recovery from alternate fields and authoritative NBA snapshots."""
from collections import defaultdict
import json
import math
from pathlib import Path
import re
import threading

from nba_api.stats.endpoints import boxscoretraditionalv3

from backend.db import utcnow

OVERRIDE_LOCK = threading.Lock()


def normalized_coordinates(action):
    """Return NBA basket-relative tenths of feet, retaining supplied legacy values."""
    legacy_x, legacy_y = action.get("xLegacy"), action.get("yLegacy")
    if legacy_x is not None and legacy_y is not None:
        return legacy_x, legacy_y
    x, y, side = action.get("x"), action.get("y"), action.get("side")
    if not isinstance(x,(int,float)) or not isinstance(y,(int,float)) or side not in {"left","right"}:
        return legacy_x, legacy_y
    if not math.isfinite(x) or not math.isfinite(y) or not (0<=x<=100 and 0<=y<=100):
        return legacy_x, legacy_y
    # The live feed expresses positions as percentages of a 94 x 50 ft court.
    # Basket center is 5.25 ft from the baseline. Right-side shots rotate 180°.
    derived_x = (50-y)*5 if side=="left" else (y-50)*5
    derived_y = ((x if side=="left" else 100-x)*.94-5.25)*10
    return (legacy_x if legacy_x is not None else round(derived_x,1),
            legacy_y if legacy_y is not None else round(derived_y,1))


def _minutes_seconds(value):
    if not value:
        return 0
    parts=str(value).split(":")
    if len(parts)!=2:
        raise ValueError("Unexpected range-boxscore minutes format")
    return float(parts[0])*60+float(parts[1])


def period_starters_from_rows(rows, game_id):
    active=defaultdict(set)
    for row in rows:
        if str(row.get("gameId"))!=game_id:
            raise ValueError("Period snapshot returned a different game")
        if _minutes_seconds(row.get("minutes"))>0:
            active[int(row["teamId"])].add(int(row["personId"]))
    if len(active)!=2 or any(len(players)!=5 or any(p<=0 for p in players) for players in active.values()):
        raise ValueError("Period snapshot must identify five active players for each team")
    return {team:sorted(players) for team,players in active.items()}


def apply_opening_substitutions(starters, actions, period):
    result={int(team):set(players) for team,players in starters.items()}
    opening_clock='PT12M00.00S' if period<=4 else 'PT05M00.00S'
    for action in actions:
        if action.get('period')!=period:
            continue
        if action.get('actionType')=='period' and action.get('subType')=='start':
            break
        if action.get('actionType')!='substitution' or action.get('clock')!=opening_clock:
            continue
        team=int(action['teamId']);player=int(action['personId'])
        if team not in result:
            raise ValueError('Opening substitution belongs to an unknown team')
        if action.get('subType')=='out':result[team].discard(player)
        elif action.get('subType')=='in':result[team].add(player)
    if any(len(players)!=5 for players in result.values()):
        raise ValueError('Opening substitutions do not produce five active players per team')
    return {team:sorted(players) for team,players in result.items()}


def _save_override(game_id,period,starters,cache):
    override_path=cache/'overrides'/'missing_period_starters.json'
    with OVERRIDE_LOCK:
        overrides=json.loads(override_path.read_text(encoding='utf-8')) if override_path.exists() else {}
        overrides.setdefault(game_id,{})[str(period)]={str(k):v for k,v in starters.items()}
        override_path.parent.mkdir(parents=True,exist_ok=True)
        temporary=override_path.with_suffix('.tmp')
        temporary.write_text(json.dumps(overrides),encoding='utf-8')
        temporary.replace(override_path)


def normalize_cached_overrides(game_id,cache):
    path=cache/'overrides'/'missing_period_starters.json'
    if not path.exists():return
    with OVERRIDE_LOCK:
        saved=json.loads(path.read_text(encoding='utf-8')).get(game_id,{})
    if not saved:return
    raw=json.loads((cache/'pbp'/f'live_{game_id}.json').read_text(encoding='utf-8'))
    actions=sorted(raw['game']['actions'],key=lambda a:(a['period'],a['orderNumber']))
    for period,starters in saved.items():
        corrected=apply_opening_substitutions(starters,actions,int(period))
        if corrected!={int(k):sorted(v) for k,v in starters.items()}:
            _save_override(game_id,period,corrected,cache)


def recover_period_starters(game_id, period, cache:Path):
    """Use an opening interval before substitutions, accepting only a 5+5 snapshot."""
    start=720*(period-1) if period<=4 else 2880+300*(period-5)
    raw=json.loads((cache/'pbp'/f'live_{game_id}.json').read_text(encoding='utf-8'))
    period_length=720 if period<=4 else 300
    substitutions=[]
    for action in raw['game']['actions']:
        if action.get('period')==period and action.get('actionType')=='substitution':
            clock=re.fullmatch(r'PT(\d+)M([\d.]+)S',action.get('clock',''))
            if clock:
                elapsed=period_length-(int(clock[1])*60+float(clock[2]))
                if elapsed>0:substitutions.append(elapsed)
    maximum=min(30,min(substitutions)-.1) if substitutions else 30
    windows=sorted(set(round(min(seconds,maximum)*10) for seconds in (2,10,30) if min(seconds,maximum)>=1))
    starters=None
    for window in windows:
        params={"game_id":game_id,"range_type":2,"start_period":0,"end_period":0,
                "start_range":start*10,"end_range":start*10+window}
        suffix='' if window==20 else f'_{window}'
        path=cache / "game_details" / f"range_{game_id}_{period}{suffix}.json"
        if path.exists():
            payload=json.loads(path.read_text(encoding="utf-8"))
        else:
            payload=boxscoretraditionalv3.BoxScoreTraditionalV3(**params,timeout=20).get_normalized_dict()
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_text(json.dumps(payload),encoding="utf-8")
            path.with_suffix(".manifest.json").write_text(json.dumps({
                "source":"https://stats.nba.com/stats/boxscoretraditionalv3","parameters":params,
                "fetched":utcnow(),"purpose":"authoritative period starter recovery"}),encoding="utf-8")
        try:
            starters=period_starters_from_rows(payload['PlayerStats'],game_id)
            break
        except ValueError:
            continue
    if starters is None:
        raise ValueError('No opening snapshot identified five active players per team before substitutions')
    actions=sorted(raw['game']['actions'],key=lambda a:(a['period'],a['orderNumber']))
    starters=apply_opening_substitutions(starters,actions,period)
    _save_override(game_id,period,starters,cache)
    return starters
