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
