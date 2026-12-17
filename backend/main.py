from contextlib import asynccontextmanager
from datetime import date
import logging
from pathlib import Path
from typing import Annotated, Literal

from apscheduler.executors.pool import ThreadPoolExecutor
from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi import Path as PathParam
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, select

from backend import queries
from backend.config import HISTORY_START_SEASON, REFRESH_HOUR, REFRESH_MODE, ROOT, SCHEDULER_ENABLED, STARTUP_REFRESH, TIMEZONE
from backend.db import Game, ImportRun, Player, PlayerBox, SessionLocal, init_db
from backend.photos import get_photo
from backend.pipeline import sync_history
from backend.startup import StartupRefresh

log = logging.getLogger("lineup.api")


def daily_refresh():
    try:
        log.info("Daily history refresh finished: %s",sync_history(recent=True))
    except Exception:
        log.exception("Daily NBA refresh failed; previously published games remain available")


@asynccontextmanager
async def lifespan(app):
    init_db()
    # Serialize the daily import and launch checks, including at the 7am boundary.
    scheduler = BackgroundScheduler(timezone=TIMEZONE, executors={"default": ThreadPoolExecutor(1)})
    app.state.startup = StartupRefresh(scheduler, STARTUP_REFRESH)
    if SCHEDULER_ENABLED:
        scheduler.add_job(daily_refresh,"cron",hour=REFRESH_HOUR,minute=0,id="nba-daily",max_instances=1,coalesce=True,misfire_grace_time=3600)
    if SCHEDULER_ENABLED or STARTUP_REFRESH:
        scheduler.start()
    try:
        app.state.startup.start()
        yield
    finally:
        if scheduler.running:
            scheduler.shutdown(wait=False)


app = FastAPI(title="LineupIntelligence API",version="0.1.0",lifespan=lifespan)
app.add_middleware(CORSMiddleware,allow_origins=["http://127.0.0.1:5173","http://localhost:5173"],allow_methods=["GET","POST"],allow_headers=["Accept","Content-Type"])


@app.middleware("http")
async def security_headers(request,call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'"
    return response


class Scope(BaseModel):
    season: str = Field(default="2024-25",pattern=r"^20\d{2}-\d{2}$")
    season_type: Literal["Regular Season","Playoffs"] = "Regular Season"
    period: int = Field(default=0,ge=0,le=5)
    from_date: date | None = None
    to_date: date | None = None
    game_ids: str = Field(default="", max_length=1100, pattern=r"^(?:[0-9]{10}(?:,[0-9]{10})*)?$")

    @property
    def selected_games(self) -> tuple[str, ...]:
        return tuple(sorted(set(self.game_ids.split(",")))) if self.game_ids else ()

    @model_validator(mode="after")
    def valid_range(self):
        if self.from_date and self.to_date and self.from_date > self.to_date:
            raise ValueError("Start date must be before end date")
        return self


ScopeQuery = Annotated[Scope,Query()]
Sort = Literal["minutes","games","off_poss","def_poss","off_rating","def_rating","net_rating","efg","fg_pct","three_pct","tov_pct","orb_pct","drb_pct","ft_rate","pace"]


@app.get("/api/health")
def health():
    return {"status":"ok","version":"0.1.0"}


@app.post("/api/startup")
def check_startup():
    return app.state.startup.start()


@app.get("/api/startup")
def startup_progress():
    return app.state.startup.status


@app.get("/api/meta")
def meta():
    with SessionLocal() as db:
        run = db.scalar(select(ImportRun).order_by(ImportRun.id.desc()).limit(1))
        latest = {"status":run.status,"started":run.started,"finished":run.finished,"imported":run.imported,"failed":len(run.errors),"expected":run.expected} if run else None
    return {"league":"NBA","seasons":queries.coverage(),"updated":queries.revision(),"last_import":latest,
            "schedule":{"enabled":SCHEDULER_ENABLED,"mode":REFRESH_MODE,"hour":REFRESH_HOUR,"timezone":TIMEZONE,"history_start":HISTORY_START_SEASON},
            "methodology":"Observed units. Ratings use pbpstats possession counts; shots use event-time lineups. Percentiles use the same season, period and unit size."}


@app.get("/api/teams")
def teams(scope:ScopeQuery):
    with SessionLocal() as db:
        games = list(db.scalars(queries.game_scope(select(Game),scope)))
    counts = {t:sum(g.home_team == t or g.away_team == t for g in games) for t in queries.TEAMS}
    return [{**t,"games":counts[t["id"]]} for t in queries.TEAMS.values()]


@app.get("/api/roster")
def roster(scope:ScopeQuery,team_id:int=Query(gt=0)):
    return queries.roster(scope,team_id)


@app.get("/api/team-games")
def team_games(scope:ScopeQuery, team_id:int=Query(gt=0)):
    return queries.team_games(scope, team_id)


@app.get("/api/team-analysis")
def team_analysis(scope:ScopeQuery, team_id:int=Query(gt=0)):
    return {"metrics": queries.team_metrics(scope, team_id), "shooting": queries.shot_data(scope, team_id)}


@app.get("/api/lineups")
def lineups(scope:ScopeQuery,size:int=Query(5,ge=1,le=5),team_id:int|None=Query(None,gt=0),
            min_poss:int=Query(0,ge=0,le=10000),rank_min_poss:int=Query(20,ge=1,le=10000),min_minutes:float=Query(0,ge=0,le=10000),
            metric:Sort="net_rating",floor:float|None=Query(None,allow_inf_nan=False),sort:Sort="minutes",direction:Literal["asc","desc"]="desc",
            q:str=Query("",max_length=100),page:int=Query(1,ge=1,le=10000),limit:int=Query(25,ge=1,le=100)):
    units = queries.all_units(scope,size,rank_min_poss)
    observed_total=sum(team_id is None or u['team_id']==team_id for u in units)
    filtered = [u for u in units if (team_id is None or u["team_id"] == team_id)
                and min(u["off_poss"],u["def_poss"]) >= min_poss and u["minutes"] >= min_minutes
                and (floor is None or (u[metric] is not None and u[metric] >= floor))
                and (not q or q.casefold() in " ".join(p["name"] for p in u["players"]).casefold())]
    valid = sorted((u for u in filtered if u[sort] is not None),key=lambda u:(u[sort],u["key"]),reverse=direction == "desc")
    valid.extend(u for u in filtered if u[sort] is None)
    return {"items":valid[(page-1)*limit:page*limit],"total":len(valid),"page":page,"limit":limit,
            "peer_count":sum(u["qualified"] for u in units),"observed_total":observed_total,"rank_min_poss":rank_min_poss}


@app.get("/api/analyze")
def analyze(scope:ScopeQuery,team_id:int=Query(gt=0),players:str=Query(max_length=80),min_poss:int=Query(20,ge=1,le=10000),
            without: str = Query("", max_length=80)):
    try:
        ids = sorted(map(int, players.split(",")))
        off_ids = list(map(int, without.split(","))) if without else []
    except ValueError:
        raise HTTPException(422,"Player IDs must be comma-separated integers")
    available = {p["id"] for p in queries.roster(scope,team_id)}
    if not 1 <= len(ids) <= 5 or len(set(ids)) != len(ids) or not set(ids).issubset(available):
        raise HTTPException(422,"Select 1–5 different players who played for this team in the selected season")
    excluded = set(off_ids)
    if len(excluded) != len(off_ids) or not excluded.issubset(ids):
        raise HTTPException(422, "WITHOUT must contain distinct selected player IDs")
    required = set(ids) - excluded
    if excluded:
        unit, teammates, peer_count = queries.wowy_units(scope, team_id, required, excluded, min_poss)
    else:
        units = queries.all_units(scope, len(ids), min_poss)
        unit = next((u for u in units if u["team_id"] == team_id and u["player_ids"] == ids), None)
        teammates = sorted((u for u in units if u["team_id"] == team_id and u["player_ids"] != ids),
                           key=lambda u: u["minutes"], reverse=True)[:6]
        peer_count = sum(u["qualified"] for u in units)
    return {"unit": unit, "shooting": queries.shot_data(scope, team_id, required, excluded=excluded),
            "related": teammates, "peer_count": peer_count, "without_ids": sorted(excluded)}


@app.get("/api/players/{player_id}")
def player(player_id:int,scope:ScopeQuery,team_id:int|None=Query(None,gt=0)):
    result = queries.player_detail(player_id,scope,team_id)
    if result is None:
        raise HTTPException(404,"Player not found in the imported data")
    return result


@app.get("/api/players/{player_id}/photo", response_class=FileResponse)
def player_photo(player_id: int):
    with SessionLocal() as db:
        if db.get(Player, player_id) is None:
            raise HTTPException(404, "Player not found")
    target = get_photo(player_id)
    if target is None:
        raise HTTPException(404, "Player photo unavailable", headers={"Cache-Control": "no-store"})
    return FileResponse(target, media_type="image/png", headers={"Cache-Control": "public, max-age=86400"})


@app.get('/api/players/{player_id}/photo/{season}/{team_id}', response_class=FileResponse)
def archived_player_photo(player_id: Annotated[int, PathParam(gt=0,le=2147483647)],
                          season: Annotated[str, PathParam(pattern=r'^20\d{2}-\d{2}$')],
                          team_id: Annotated[int, PathParam(gt=0,le=2147483647)]):
    # Membership is season-wide, independent of the selected quarter or date range.
    with SessionLocal() as db:
        membership = db.scalar(select(PlayerBox.player_id).join(Game).where(
            PlayerBox.player_id==player_id, PlayerBox.team_id==team_id, Game.season==season).limit(1))
    if membership is None:
        raise HTTPException(404, 'No imported appearances for this player, season and team', headers={'Cache-Control':'no-store'})
    target = get_photo(player_id, season, team_id)
    if target is None:
        raise HTTPException(404, 'Season photo unavailable', headers={'Cache-Control':'no-store'})
    return FileResponse(target, media_type='image/png', headers={
        'Cache-Control':'public, max-age=86400', 'X-Photo-Season':season, 'X-Photo-Team':str(team_id)})


DIST = ROOT / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/assets",StaticFiles(directory=DIST / "assets"),name="assets")

    @app.get("/")
    def index():
        # The HTML points to hashed assets and must reflect the latest build.
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-store"})
