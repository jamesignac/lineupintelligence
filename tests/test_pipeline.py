import gzip
import json
from pathlib import Path

import pytest
from sqlalchemy import func, select

from backend import pipeline
from backend.db import Game, SessionLocal, Shot, UnitPeriod


@pytest.fixture
def source_game(tmp_path, monkeypatch):
    with gzip.open(Path(__file__).parent / "fixtures/nba_0022400001.json.gz", "rt", encoding="utf-8") as f:
        data = json.load(f)
    cache = tmp_path / "pbpstats"
    for folder, key in [("pbp", "pbp"), ("game_details", "box")]:
        (cache / folder).mkdir(parents=True)
        (cache / folder / "live_0022400001.json").write_text(json.dumps(data[key]),encoding="utf-8")
    monkeypatch.setattr(pipeline, "DATA_DIR", tmp_path)
    return data, cache


def test_actual_nba_game_reconciles_score_shots_and_clock(source_game):
    data, cache = source_game
    units, shots = pipeline.parse_game("0022400001", data["box"]["game"], cache)
    assert len(shots) == 175
    assert sum(s["made"] * s["value"] for s in shots) == 204
    assert sum(stats.get("points",0) for stats in units.values()) == 233
    assert sum(stats.get("seconds",0) for stats in units.values()) == 5760
    assert all(len(set(players)) == 5 for team,players,period in units)
    for side in ('homeTeam', 'awayTeam'):
        team = data['box']['game'][side]
        other = data['box']['game']['awayTeam' if side == 'homeTeam' else 'homeTeam']
        totals = {key: sum(s.get(key, 0) for (tid, _, _), s in units.items() if tid == team['teamId'])
                  for key in ('drb', 'opp_orb')}
        assert totals['drb'] == team['statistics']['reboundsDefensive'] + team['statistics']['reboundsTeamDefensive']
        # pbpstats includes real team rebounds and excludes dead-ball bookkeeping.
        assert totals['opp_orb'] == sum(s.get('orb', 0) for (tid, _, _), s in units.items() if tid == other['teamId'])
    assert all('drb' in s and 'opp_orb' in s for s in units.values())
    # The administrative Game End record has possession=0. It must not add
    # a defensive possession to both teams or swallow the actual final possession.
    home = data['box']['game']['homeTeam']['teamId']
    away = data['box']['game']['awayTeam']['teamId']
    possessions = {tid: {key: sum(s.get(key, 0) for (team, _, _), s in units.items() if team == tid)
                         for key in ('off_poss', 'def_poss')} for tid in (home, away)}
    assert possessions[home]['off_poss'] == possessions[away]['def_poss']
    assert possessions[away]['off_poss'] == possessions[home]['def_poss']
    assert sum(p['off_poss'] for p in possessions.values()) == 198


def test_reimport_is_idempotent_and_bad_revision_preserves_last_valid_game(client, source_game):
    data, cache = source_game
    first=pipeline.ingest_game("0022400001","2024-25")
    second=pipeline.ingest_game("0022400001","2024-25")
    assert first == second
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Shot)) == 175
        assert db.get(Game,"0022400001").home_score == 116
    data["box"]["game"]["homeTeam"]["score"] = 999
    (cache / "game_details/live_0022400001.json").write_text(json.dumps(data["box"]),encoding="utf-8")
    with pytest.raises(ValueError,match="Score mismatch"):
        pipeline.ingest_game("0022400001","2024-25")
    with SessionLocal() as db:
        assert db.get(Game,"0022400001").home_score == 116
        assert db.scalar(select(func.count()).select_from(Shot)) == 175


def test_invalid_game_id_cannot_be_used_as_an_archive_path():
    with pytest.raises(ValueError,match="Invalid NBA game ID"):
        pipeline.ingest_game("../../secrets","2024-25")


def test_postgame_memos_cannot_add_possessions(source_game):
    data, cache = source_game
    expected = pipeline.parse_game('0022400001', data['box']['game'], cache)
    last = data['pbp']['game']['actions'][-1]
    data['pbp']['game']['actions'].append({**last, 'actionNumber': 9999,
                                         'orderNumber': last['orderNumber'] + 1000,
                                         'actionType': 'memo', 'subType': '',
                                         'description': 'Postgame statistical milestone'})
    (cache/'pbp/live_0022400001.json').write_text(json.dumps(data['pbp']), encoding='utf-8')
    assert pipeline.parse_game('0022400001', data['box']['game'], cache) == expected


def test_game_cannot_be_imported_under_a_different_season():
    with pytest.raises(ValueError,match="does not match"):
        pipeline.ingest_game("0022400001","2026-27")


def test_newer_live_feed_without_system_event_person_ids_still_reconciles(source_game):
    data, cache = source_game
    for event in data["pbp"]["game"]["actions"]:
        if event.get("personId") == 0:
            event.pop("personId", None)
    (cache / "pbp/live_0022400001.json").write_text(json.dumps(data["pbp"]),encoding="utf-8")
    units, shots = pipeline.parse_game("0022400001", data["box"]["game"], cache)
    assert len(shots) == 175
    assert sum(s.get("points",0) for s in units.values()) == 233


def test_authoritative_event_order_is_used_when_feed_array_is_out_of_order(source_game):
    data, cache = source_game
    events=data["pbp"]["game"]["actions"]
    by_id={e["actionNumber"]:i for i,e in enumerate(events)}
    rebound_index=next(i for i,e in enumerate(events) if e["actionType"]=="rebound" and e.get("shotActionNumber") in by_id)
    shot_index=by_id[events[rebound_index]["shotActionNumber"]]
    events[shot_index],events[rebound_index]=events[rebound_index],events[shot_index]
    (cache / "pbp/live_0022400001.json").write_text(json.dumps(data["pbp"]),encoding="utf-8")
    units,shots=pipeline.parse_game("0022400001",data["box"]["game"],cache)
    assert len(shots)==175
    assert sum(s.get("seconds",0) for s in units.values())==5760


def test_existing_missing_shot_coordinates_can_be_repaired_from_cached_source(client,source_game):
    from backend.maintenance import repair_shot_locations
    data,cache=source_game
    pipeline.ingest_game('0022400001','2024-25')
    with SessionLocal.begin() as db:
        shot=db.scalar(select(Shot).order_by(Shot.event_id))
        event_id=shot.event_id
        expected=(shot.x,shot.y)
        shot.x=shot.y=None
    result=repair_shot_locations(cache)
    assert result['recovered']==1
    assert result['remaining']==0
    with SessionLocal() as db:
        shot=db.get(Shot,('0022400001',event_id))
        assert (shot.x,shot.y)==expected


def test_lineup_publication_requires_individual_player_minute_reconciliation(source_game):
    data,cache=source_game
    player=next(p for p in data['box']['game']['homeTeam']['players'] if p.get('played')=='1')
    player['statistics']['minutes']='PT99M00S'
    with pytest.raises(ValueError,match='Player minute mismatch'):
        pipeline.parse_game('0022400001',data['box']['game'],cache)


def test_quarantining_a_known_bad_publication_preserves_source_files_and_diagnostics(client,source_game):
    from backend.maintenance import quarantine_game
    from backend.db import ImportRun
    data,cache=source_game
    pipeline.ingest_game('0022400001','2024-25')
    quarantine_game('0022400001','Verified player minute mismatch')
    with SessionLocal() as db:
        assert db.get(Game,'0022400001') is None
        assert db.scalar(select(func.count()).select_from(Shot))==0
        run=db.scalar(select(ImportRun).order_by(ImportRun.id.desc()))
        assert run.errors[0]['message']=='Verified player minute mismatch'
    assert (cache/'pbp/live_0022400001.json').exists()
