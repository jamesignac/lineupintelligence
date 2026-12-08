def test_analysis_subset_and_period_scope(client):
    params={"season":"2024-25","team_id":1610612738,"players":"1,2","min_poss":1}
    all_game=client.get("/api/analyze",params=params)
    assert all_game.status_code == 200
    assert all_game.json()["unit"]["off_rating"] == 150
    fourth=client.get("/api/analyze",params={**params,"period":4}).json()
    assert fourth["unit"]["off_rating"] == 200
    assert fourth["unit"]["minutes"] == 2


def test_invalid_units_are_rejected(client):
    for players in ["", "999", "1,1", "1,2,3,4,5,6", "1,999", "1,bad"]:
        response=client.get("/api/analyze",params={"season":"2024-25","team_id":1610612738,"players":players})
        assert response.status_code == 422


def test_unobserved_combination_is_empty_not_zero_performance(client):
    response=client.get("/api/analyze",params={"season":"2024-25","team_id":1610612738,"players":"5,6"})
    assert response.status_code == 200
    assert response.json()["unit"] is None


def test_no_games_in_date_range_returns_empty_analysis_for_valid_teammates(client):
    response=client.get("/api/analyze",params={"season":"2024-25","team_id":1610612738,"players":"1,2","from_date":"2025-01-01"})
    assert response.status_code == 200
    assert response.json()["unit"] is None


def test_viewer_filters_and_server_sort(client):
    response=client.get("/api/lineups",params={"season":"2024-25","size":5,"min_poss":1,"sort":"off_rating","direction":"desc","min_minutes":1})
    assert response.status_code == 200
    assert response.json()["items"][0]["off_rating"] == 200
    assert response.json()["total"] == 2
    assert client.get("/api/lineups",params={"sort":"garbage"}).status_code == 422


def test_viewer_can_sort_and_filter_defensive_rebounding_and_pace(client):
    from sqlalchemy import select
    from backend.db import SessionLocal, UnitPeriod
    with SessionLocal.begin() as db:
        for row in db.scalars(select(UnitPeriod)):
            row.stats = {**row.stats, 'drb': 9 if row.period == 1 else 6, 'opp_orb': 3}
    response = client.get('/api/lineups', params={'season': '2024-25', 'sort': 'drb_pct', 'metric': 'drb_pct', 'floor': 70, 'rank_min_poss': 1})
    assert response.status_code == 200
    units = response.json()['items']
    assert len(units) == 1
    assert units[0]['drb_pct'] == 75
    assert units[0]['pace'] == 240
    assert units[0]['percentiles']['drb_pct'] is not None
    assert 'pace' not in units[0]['percentiles']
    assert client.get('/api/lineups', params={'season': '2024-25', 'sort': 'pace'}).status_code == 200


def test_viewer_shows_low_sample_units_by_default_without_granting_percentiles(client):
    response=client.get('/api/lineups',params={'season':'2024-25','size':5}).json()
    assert response['total']==response['observed_total']==2
    assert all(not row['qualified'] for row in response['items'])
    assert response['rank_min_poss']==20
    filtered=client.get('/api/lineups',params={'season':'2024-25','size':5,'min_poss':20}).json()
    assert filtered['total']==0
    assert filtered['observed_total']==2


def test_roster_respects_historical_membership_and_player_stats(client):
    assert len(client.get("/api/roster",params={"season":"2024-25","team_id":1610612738}).json()) == 6
    assert client.get("/api/players/1",params={"season":"2024-25"}).json()["stats"]["ppg"] == 4
    assert client.get("/api/players/999",params={"season":"2024-25"}).status_code == 404


def test_coverage_includes_discovered_season_even_before_first_import(client):
    from backend.db import SessionLocal,Inventory
    with SessionLocal.begin() as db:
        db.add(Inventory(season='2025-26',season_type='Regular Season',game_ids=['0022500001','0022500002']))
    coverage=client.get('/api/meta').json()['seasons']
    missing=next(row for row in coverage if row['season']=='2025-26')
    assert missing['games']==0
    assert missing['expected']==2
    assert missing['missing_games']==2
    assert missing['status']=='not_imported'


def test_shot_coverage_reconciles_locations_and_full_court_attempts(client):
    from backend.db import SessionLocal,Shot
    with SessionLocal.begin() as db:
        for event_id,x,y in [(1,10,50),(2,0,650),(3,None,None)]:
            db.add(Shot(game_id='0022400001',event_id=event_id,team_id=1610612738,player_id=1,period=1,clock='PT01M00S',players=[1,2,3,4,5],made=0,value=3,x=x,y=y,description='Test attempt'))
    data=client.get('/api/analyze',params={'season':'2024-25','team_id':1610612738,'players':'1,2'}).json()['shooting']
    assert data['attempts']==3
    assert data['located_attempts']==2
    assert data['missing_locations']==1
    assert data['beyond_half_court']==1


def test_quarantined_games_disappear_from_cached_lineup_results(client):
    from backend.maintenance import quarantine_game
    from backend.db import SessionLocal,Game
    with SessionLocal.begin() as db:
        db.add(Game(id='0022400003',season='2024-25',season_type='Regular Season',date='2024-11-13',home_team=1,away_team=2,home_score=0,away_score=0))
    assert client.get('/api/lineups',params={'season':'2024-25'}).json()['total']==2
    quarantine_game('0022400001','Confirmed source inconsistency')
    assert client.get('/api/lineups',params={'season':'2024-25'}).json()['total']==0


def test_app_html_is_not_cached_across_frontend_builds(client, monkeypatch, tmp_path):
    from backend import main
    monkeypatch.setattr(main, 'DIST', tmp_path)
    index = tmp_path/'index.html'
    index.write_text('<html>previous build</html>', encoding='utf-8')
    first = client.get('/')
    assert first.headers['cache-control'] == 'no-store'
    index.write_text('<html>photo-enabled build</html>', encoding='utf-8')
    current = client.get('/')
    assert current.headers['cache-control'] == 'no-store'
    assert current.text == '<html>photo-enabled build</html>'


def test_team_game_selection_combines_raw_samples_and_scopes_other_views(client):
    from backend.db import Game, PlayerBox, SessionLocal, Shot, UnitPeriod

    team = 1610612738
    first, second, third = "0022400001", "0022400002", "0022400003"
    players = [1, 2, 3, 4, 5]
    with SessionLocal.begin() as db:
        for game_id, game_date, points, possessions in [
            (second, "2024-11-14", 10, 5),
            (third, "2024-11-16", 5, 5),
        ]:
            db.add(Game(id=game_id, season="2024-25", season_type="Regular Season",
                        date=game_date, home_team=1610612737, away_team=team,
                        home_score=4, away_score=points))
            db.flush()
            db.add(UnitPeriod(game_id=game_id, team_id=team, period=1,
                              unit_key="1-2-3-4-5", players=players, stats={
                                  "seconds": 60, "points": points, "opp_points": 4,
                                  "off_poss": possessions, "def_poss": possessions,
                              }))
            db.add(PlayerBox(game_id=game_id, team_id=team, player_id=1,
                             stats={"points": points, "seconds": 60}))
        for game_id, shooter in [(first, 1), (second, 2), (third, 1)]:
            db.add(Shot(game_id=game_id, event_id=1, team_id=team, player_id=shooter,
                        period=1, clock="PT01M00S", players=players, made=1, value=2,
                        x=10, y=50, description="Test attempt"))

    scope = {"team_id": team, "game_ids": f"{second},{first}", "period": 1}
    games = client.get("/api/team-games", params=scope).json()
    assert [game["id"] for game in games] == [third, second, first]
    assert games[1]["home"] is False
    assert games[1]["points"] == 10

    grouped = client.get("/api/team-analysis", params=scope).json()
    assert grouped["metrics"]["games"] == 2
    assert grouped["metrics"]["off_rating"] == 133.33
    assert grouped["shooting"]["shooters"] == {"1": "Player 1", "2": "Player 2"}

    single = {**scope, "from_date": "2024-11-14", "to_date": "2024-11-14"}
    metrics = client.get("/api/team-analysis", params=single).json()["metrics"]
    assert metrics["off_rating"] == 200
    assert metrics["games"] == 1
    assert client.get("/api/lineups", params=single).json()["items"][0]["games"] == 1
    assert client.get("/api/players/1", params=scope).json()["stats"]["ppg"] == 7
    profile = client.get("/api/players/1", params=single).json()
    assert profile["stats"]["ppg"] == 10
    assert profile["shooting"]["shots"] == []
    assert client.get("/api/roster", params=single).json()[0]["games"] == 1
    assert client.get("/api/team-analysis", params={**scope, "game_ids": "bad"}).status_code == 422


def test_single_player_unit_includes_every_lineup_with_that_player(client):
    scope = {"season": "2024-25", "team_id": 1610612738, "min_poss": 1}
    result = client.get("/api/analyze", params={**scope, "players": "1"})
    assert result.status_code == 200
    unit = result.json()["unit"]
    assert unit["player_ids"] == [1]
    assert unit["minutes"] == 4
    assert unit["games"] == 1
    assert unit["off_rating"] == 150

    fourth = client.get("/api/analyze", params={**scope, "players": "1", "period": 4})
    assert fourth.json()["unit"]["off_rating"] == 200
    list_result = client.get("/api/lineups", params={**scope, "size": 1})
    assert list_result.status_code == 200
    assert list_result.json()["total"] == 6
    assert any(row["key"] == unit["key"] for row in list_result.json()["items"])


def test_lineup_shooting_requires_selected_shooter_and_selected_players_on_court(client):
    from backend.db import SessionLocal, Shot

    together = [1, 2, 3, 4, 5]
    with SessionLocal.begin() as db:
        for event, shooter, on_court in [
            (1, 1, together),
            (2, 2, together),
            (3, 3, together),
            (4, 1, [1, 3, 4, 5, 6]),
        ]:
            db.add(Shot(game_id="0022400001", event_id=event, team_id=1610612738,
                        player_id=shooter, period=1, clock="PT01M00S",
                        players=on_court, made=1, value=3, x=10, y=50,
                        description="Test attempt"))

    params = {"team_id": 1610612738}
    pair = client.get("/api/analyze", params={**params, "players": "1,2"}).json()
    assert {s["player_id"] for s in pair["shooting"]["shots"]} == {1, 2}
    assert pair["shooting"]["attempts"] == pair["shooting"]["zones"][0]["attempts"] == 2
    assert pair["unit"]["fga"] == 16

    single = client.get("/api/analyze", params={**params, "players": "1"}).json()["shooting"]
    assert single["shooters"] == {"1": "Player 1"}
    assert single["attempts"] == 2
    assert all(s["player_id"] == 1 for s in single["shots"])

    team = client.get("/api/team-analysis", params=params).json()["shooting"]
    assert team["attempts"] == 4
