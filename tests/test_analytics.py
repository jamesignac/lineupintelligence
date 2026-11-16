from backend.analytics import calculate_metrics, percentile, combine_units


def test_rates_use_summed_denominators_not_mean_of_ratings():
    rows = [dict(players=[1, 2, 3, 4, 5], team_id=1, period=1, stats={"points": 10, "off_poss": 10}),
            dict(players=[1, 2, 6, 7, 8], team_id=1, period=1, stats={"points": 90, "off_poss": 50})]
    units = combine_units(rows, 2)
    pair = next(r for r in units if r["player_ids"] == [1, 2])
    assert pair["off_rating"] == 166.67
    assert pair["off_poss"] == 60


def test_missing_denominators_stay_null():
    assert calculate_metrics({})["off_rating"] is None
    assert calculate_metrics({})["efg"] is None


def test_lower_defensive_rating_ranks_better_and_ties_use_midrank():
    assert percentile(100, [100, 110, 120], lower_better=True) == 83
    assert percentile(110, [100, 110, 120]) == 50
    assert percentile(100, [100, 100]) == 50


def test_subsets_do_not_double_count_a_five_player_unit():
    rows = [dict(players=[1, 2, 3, 4, 5], team_id=1, period=1, stats={"seconds": 60, "points": 4})]
    assert len(combine_units(rows, 2)) == 10
    assert combine_units(rows, 5)[0]["minutes"] == 1


def test_defensive_rebounding_and_pace_use_their_own_denominators():
    metrics = calculate_metrics({"seconds": 720, "off_poss": 24, "def_poss": 26,
                                 "orb": 2, "opp_drb": 8, "drb": 9, "opp_orb": 3})
    assert metrics["orb_pct"] == 20
    assert metrics["drb_pct"] == 75
    assert metrics["pace"] == 100
    assert metrics["off_poss"] == 24
    assert metrics["def_poss"] == 26


def test_new_metrics_do_not_invent_values_for_missing_data_or_zero_time():
    assert calculate_metrics({"seconds": 0, "off_poss": 10})["pace"] is None
    assert calculate_metrics({"orb": 5, "opp_drb": 10})["drb_pct"] is None
    assert calculate_metrics({"drb": 0, "opp_orb": 0})["drb_pct"] is None


def test_partially_rebuilt_units_do_not_publish_a_partial_rebound_rate():
    rows = [dict(players=[1, 2, 3, 4, 5], team_id=1, stats={"drb": 9, "opp_orb": 3}),
            dict(players=[1, 2, 3, 4, 6], team_id=1, stats={"orb": 2})]
    pair = next(u for u in combine_units(rows, 2) if u['player_ids'] == [1, 2])
    assert pair['drb_pct'] is None
