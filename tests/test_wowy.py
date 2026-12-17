from backend.db import Game, SessionLocal, Shot, UnitPeriod

TEAM = 1610612738
BASE = {"team_id": TEAM, "players": "5", "min_poss": 1}


def test_wowy_single_player_keeps_peer_group_and_filters_periods(client):
    default = client.get("/api/analyze", params=BASE).json()
    assert default == client.get("/api/analyze", params={**BASE, "without": ""}).json()
    assert default["unit"]["off_rating"] == 100
    params = {**BASE, "without": "5"}
    off = client.get("/api/analyze", params=params).json()
    assert off["unit"]["off_rating"] == 200
    assert off["unit"]["without_ids"] == [5]
    assert off["unit"]["peer_count"] == default["unit"]["peer_count"] == 6
    assert off["unit"]["percentiles"]["off_rating"] == 92
    assert off["related"][0]["player_ids"] == [1, 2, 3, 4, 6]
    assert client.get("/api/analyze", params={**params, "period": 1}).json()["unit"] is None
    fourth = client.get("/api/analyze", params={**params, "period": 4}).json()["unit"]
    assert fourth["off_rating"] == 200 and fourth["peer_count"] == 5
    assert client.get("/api/analyze", params={**params, "without": "3"}).status_code == 422
    assert client.get("/api/analyze", params={**params, "players": "5,5"}).status_code == 422


def test_without_counts_only_disjoint_lineups_and_team_shots(client):
    # Existing rows include player 5 or 6 individually. Neither belongs in the off sample.
    first, second = "0022400001", "0022400002"
    with SessionLocal.begin() as db:
        db.add(Game(id=second, season="2024-25", season_type="Regular Season", date="2024-11-14",
                    home_team=TEAM, away_team=1610612737, home_score=20, away_score=10))
        db.flush()
        for game, period, players, points, poss in [
            (first, 1, [1, 2, 3, 5, 6], 3, 2),
            (first, 1, [1, 2, 3, 4, 7], 8, 4),
            (first, 2, [1, 2, 3, 4, 7], 2, 6),
            (second, 5, [1, 2, 3, 4, 7], 4, 2),
        ]:
            db.add(UnitPeriod(game_id=game, team_id=TEAM, period=period, players=players,
                              unit_key="-".join(map(str, players)),
                              stats={"seconds": 60, "points": points, "opp_points": 2,
                                     "off_poss": poss, "def_poss": poss, "fgm": 1, "fga": 2}))
        for event, game, period, player, players in [
            (1, first, 1, 5, [1, 2, 3, 5, 6]),
            (2, first, 1, 1, [1, 2, 3, 4, 5]),
            (3, first, 4, 2, [1, 2, 3, 4, 6]),
            (4, first, 1, 1, [1, 2, 3, 4, 7]),
            (5, first, 2, 2, [1, 2, 3, 4, 7]),
            (6, second, 5, 3, [1, 2, 3, 4, 7]),
            (7, first, 1, 5, [1, 2, 3, 4, 5]),
            (8, first, 4, 6, [1, 2, 3, 4, 6]),
        ]:
            db.add(Shot(game_id=game, team_id=TEAM, player_id=player, players=players,
                        event_id=event, period=period, clock="PT1M", made=1, value=2,
                        x=1, y=5, description="Test shot"))

    params = {**BASE, "players": "6,5", "without": "5,6", "min_poss": 20}
    result = client.get("/api/analyze", params=params).json()
    unit = result["unit"]
    assert (unit["minutes"], unit["games"], unit["off_poss"]) == (3, 2, 12)
    assert unit["off_rating"] == 116.67
    assert not unit["qualified"] and unit["percentiles"]["off_rating"] is None
    assert set(result["shooting"]["shooters"]) == {"1", "2", "3"}
    assert result["shooting"]["attempts"] == 3
    assert all(set(u["player_ids"]).isdisjoint([5, 6]) for u in result["related"])
    for filters in ({"game_ids": first}, {"to_date": "2024-11-12"}):
        scoped = client.get("/api/analyze", params={**params, **filters}).json()
        assert scoped["unit"]["off_rating"] == 100
        assert scoped["unit"]["games"] == 1
        assert scoped["shooting"]["attempts"] == 2
    overtime = client.get("/api/analyze", params={**params, "period": 5}).json()
    assert overtime["unit"]["minutes"] == 1
    assert list(overtime["shooting"]["shooters"]) == ["3"]
    together = client.get("/api/analyze", params={**params, "without": ""}).json()
    assert together["unit"]["points"] == 3
    assert together["shooting"]["attempts"] == 1
    for off, on, rating in [(5, 6, 200), (6, 5, 100)]:
        mixed = client.get("/api/analyze", params={**params, "without": str(off)}).json()
        assert mixed["unit"]["player_ids"] == [on]
        assert mixed["unit"]["without_ids"] == [off]
        assert mixed["unit"]["off_rating"] == rating
        assert mixed["unit"]["minutes"] == 2
        assert all(on in u["player_ids"] and off not in u["player_ids"] for u in mixed["related"])
        assert mixed["shooting"]["shooters"] == {str(on): f"Player {on}"}
        assert [s["player_id"] for s in mixed["shooting"]["shots"]] == [on]
