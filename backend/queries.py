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
    statement = statement.where(Game.season == scope.season, Game.season_type == scope.season_type)
    if scope.from_date:
        statement = statement.where(Game.date >= scope.from_date.isoformat())
    if scope.to_date:
        statement = statement.where(Game.date <= scope.to_date.isoformat())
    return statement


@lru_cache(maxsize=32)
def _unit_data(season, season_type, period, from_date, to_date, size, data_revision):
    with SessionLocal() as db:
        query = select(UnitPeriod).join(Game).where(Game.season == season, Game.season_type == season_type)
        if period:
            query = query.where(UnitPeriod.period >= 5) if period == 5 else query.where(UnitPeriod.period == period)
        if from_date:
            query = query.where(Game.date >= from_date)
        if to_date:
            query = query.where(Game.date <= to_date)
        records = [dict(game_id=r.game_id,team_id=r.team_id,players=r.players,stats=r.stats) for r in db.scalars(query)]
    return combine_units(records, size)


def all_units(scope, size, minimum):
    with AGGREGATE_LOCK:
        units = _unit_data(scope.season, scope.season_type, scope.period,
                           scope.from_date.isoformat() if scope.from_date else None,
                           scope.to_date.isoformat() if scope.to_date else None, size, dataset_revision(scope.season))
    with SessionLocal() as db:
        names = {p.id:p.name for p in db.scalars(select(Player))}
    return [{**u,"players":[{"id":p,"name":names.get(p,str(p))} for p in u["player_ids"]],
             "team":TEAMS.get(u["team_id"],{"abbreviation":"NBA","name":"NBA team","id":u["team_id"]})}
            for u in add_percentiles(units, minimum)]


def roster(scope, team_id):
    # Team membership belongs to the season, even if a date filter has no appearances.
    scope = scope.model_copy(update={"from_date":None,"to_date":None})
    with SessionLocal() as db:
        query = game_scope(select(Player,PlayerBox).join(PlayerBox,Player.id == PlayerBox.player_id).join(Game),scope)
        query = query.where(PlayerBox.team_id == team_id)
        result = {}
        for p,box in db.execute(query):
            row = result.setdefault(p.id,{"id":p.id,"name":p.name,"position":p.position,"jersey":p.jersey,"seconds":0,"games":0})
            row["seconds"] += box.stats.get("seconds",0)
            row["games"] += 1
        return sorted(result.values(),key=lambda p:p["seconds"],reverse=True)


def shot_data(scope, team_id=None, player_ids=None, shooter=None):
    selected = set(player_ids or [])
    with SessionLocal() as db:
        query = game_scope(select(Shot).join(Game),scope)
        if team_id:
            query = query.where(Shot.team_id == team_id)
        if shooter:
            query = query.where(Shot.player_id == shooter)
        if scope.period:
            query = query.where(Shot.period >= 5) if scope.period == 5 else query.where(Shot.period == scope.period)
        shots = [{"id":f"{s.game_id}:{s.event_id}","game_id":s.game_id,"player_id":s.player_id,"period":s.period,
                  "made":bool(s.made),"value":s.value,"x":s.x,"y":s.y,"description":s.description}
                 for s in db.scalars(query) if selected.issubset(set(s.players))]
    zones = defaultdict(lambda:{"attempts":0,"made":0})
    for s in shots:
        distance = ((s["x"] or 0)**2+(s["y"] or 0)**2)**.5 / 10
        zone = "No location" if s["x"] is None or s["y"] is None else "Three-point" if s["value"] == 3 else "At the rim" if distance <= 4 else "Mid-range"
        zones[zone]["attempts"] += 1
        zones[zone]["made"] += int(s["made"])
    return {"shots":shots,"zones":[{"name":k,**v,"pct":round(100*v["made"]/v["attempts"],1)} for k,v in zones.items()],
            "attempts":len(shots),"made":sum(s["made"] for s in shots),
            "missing_locations":sum(s["x"] is None or s["y"] is None for s in shots),
            "located_attempts":sum(s["x"] is not None and s["y"] is not None for s in shots),
            "beyond_half_court":sum(s["y"] is not None and s["y"]>417.5 for s in shots)}


def player_detail(player_id, scope):
    with SessionLocal() as db:
        p = db.get(Player,player_id)
        if p is None:
            return None
        query = game_scope(select(PlayerBox).join(Game),scope).where(PlayerBox.player_id == player_id)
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
    result["shooting"] = shot_data(scope,shooter=player_id)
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
