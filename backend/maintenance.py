"""Local repairs that retain original source responses and existing analytical facts."""
from collections import defaultdict
import json
from pathlib import Path

from sqlalchemy import delete, or_, select

from backend.config import DATA_DIR
from backend.db import Game, ImportRun, PlayerBox, SessionLocal, Shot, UnitPeriod, utcnow
from backend.feed_recovery import normalized_coordinates


def repair_shot_locations(cache:Path|None=None):
    cache=cache or DATA_DIR/'pbpstats'
    with SessionLocal() as db:
        missing=list(db.execute(select(Shot.game_id,Shot.event_id).where(or_(Shot.x==None,Shot.y==None))))
    grouped=defaultdict(list)
    for game_id,event_id in missing:
        grouped[game_id].append(event_id)
    recovered,errors=0,[]
    for game_id,event_ids in grouped.items():
        source_path=cache/'pbp'/f'live_{game_id}.json'
        try:
            payload=json.loads(source_path.read_text(encoding='utf-8'))
            if str(payload['game']['gameId'])!=game_id:
                raise ValueError('Source game ID does not match the stored shot')
            actions={int(a['actionNumber']):a for a in payload['game']['actions']}
            repairs=[]
            for event_id in event_ids:
                action=actions.get(event_id)
                if action is None or not action.get('isFieldGoal'):
                    continue
                x,y=normalized_coordinates(action)
                if x is not None and y is not None:
                    repairs.append((event_id,x,y))
            if repairs:
                with SessionLocal.begin() as db:
                    for event_id,x,y in repairs:
                        shot=db.get(Shot,(game_id,event_id))
                        shot.x,shot.y=x,y
                    db.get(Game,game_id).updated=utcnow()
                recovered+=len(repairs)
        except (OSError,ValueError,KeyError) as exc:
            errors.append({'game_id':game_id,'message':str(exc)[:200]})
    return {'recovered':recovered,'remaining':len(missing)-recovered,'failed':len(errors),'errors':errors}


def quarantine_game(game_id,reason):
    """Unpublish known-invalid derived facts; retain raw feeds and an audit record."""
    with SessionLocal.begin() as db:
        game=db.get(Game,game_id)
        if game is None:return
        season=game.season
        for model in (UnitPeriod,Shot,PlayerBox):
            db.execute(delete(model).where(model.game_id==game_id))
        db.delete(game)
        db.add(ImportRun(season=season,status='quarantined',imported=0,expected=1,
                         finished=utcnow(),errors=[{'game_id':game_id,'message':reason}]))
