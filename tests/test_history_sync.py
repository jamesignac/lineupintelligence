from backend import pipeline


def test_default_history_covers_five_completed_seasons_plus_current():
    from datetime import date
    from backend.config import default_history_start
    assert default_history_start(date(2026, 11, 15)) == '2021-22'
    assert default_history_start(date(2027, 5, 1)) == '2021-22'
    assert default_history_start(date(2027, 10, 25)) == '2022-23'


def test_stale_derived_games_are_rebuilt_without_refetching_archived_sources(client, monkeypatch, tmp_path):
    monkeypatch.setattr(pipeline, 'DATA_DIR', tmp_path)
    monkeypatch.setattr(pipeline, 'discover_games', lambda *a: {'0022400001': '2024-11-12'})
    calls = []
    def ingest(game_id, season, season_type, refresh):
        calls.append((game_id, refresh))
        return {'game_id': game_id}
    monkeypatch.setattr(pipeline, 'ingest_game', ingest)
    pipeline.sync_season('2024-25', recent=True, workers=1)
    assert calls == [('0022400001', False)]


def test_history_sync_includes_every_intervening_season_and_both_types(monkeypatch):
    monkeypatch.setattr(pipeline,'current_season',lambda:'2026-27')
    calls=[]
    def sync(season,season_type,**kwargs):
        calls.append((season,season_type,kwargs['recent']))
        return {'imported':1,'failed':0,'expected':1,'status':'complete'}
    monkeypatch.setattr(pipeline,'sync_season',sync)
    result=pipeline.sync_history('2024-25')
    assert calls==[(season,kind,True) for season in ['2024-25','2025-26','2026-27'] for kind in ['Regular Season','Playoffs']]
    assert result['imported']==6


def test_recent_sync_refetches_cached_games_that_never_passed_validation(client,monkeypatch,tmp_path):
    monkeypatch.setattr(pipeline,'DATA_DIR',tmp_path)
    monkeypatch.setattr(pipeline,'discover_games',lambda *a:{'0022400002':'2024-11-12'})
    calls=[]
    def ingest(game_id,season,season_type,refresh):
        calls.append(refresh)
        return {'game_id':game_id}
    monkeypatch.setattr(pipeline,'ingest_game',ingest)
    pipeline.sync_season('2024-25',recent=True,workers=1)
    assert calls==[True]
