import pytest

from backend.feed_recovery import normalized_coordinates, period_starters_from_rows, apply_opening_substitutions


def test_missing_legacy_coordinates_use_full_court_coordinates_on_both_sides():
    assert normalized_coordinates({"side":"left","x":24.7212765957,"y":42.348}) == (38.3,179.9)
    assert normalized_coordinates({"side":"right","x":83.4595744681,"y":94.958}) == (224.8,103.0)
    assert normalized_coordinates({"side":"right","x":97.8542553191,"y":0.0}) == (-250.0,-32.3)


def test_existing_coordinates_and_true_unknown_locations_are_preserved():
    assert normalized_coordinates({"xLegacy":0,"yLegacy":0}) == (0,0)
    assert normalized_coordinates({"xLegacy":-112,"yLegacy":245,"side":"left","x":10,"y":10}) == (-112,245)
    assert normalized_coordinates({"side":"left","x":None,"y":12}) == (None,None)
    assert normalized_coordinates({"side":"unknown","x":10,"y":20}) == (None,None)


def test_coordinate_conversion_agrees_with_actual_league_fixture():
    import gzip,json
    from pathlib import Path
    with gzip.open(Path(__file__).parent/'fixtures/nba_0022400001.json.gz','rt',encoding='utf-8') as file:
        actions=json.load(file)['pbp']['game']['actions']
    checked=0
    for action in actions:
        if action.get('isFieldGoal') and action.get('xLegacy') is not None and action.get('yLegacy') is not None:
            converted=normalized_coordinates({**action,'xLegacy':None,'yLegacy':None})
            assert converted[0] == pytest.approx(action['xLegacy'],abs=.6)
            assert converted[1] == pytest.approx(action['yLegacy'],abs=.6)
            checked+=1
    assert checked==175


def test_period_snapshot_requires_exactly_five_active_players_on_each_team():
    rows=[{"gameId":"0022400223","teamId":team,"personId":team*100+i,"minutes":"0:01"} for team in [1,2] for i in range(5)]
    rows.append({"gameId":"0022400223","teamId":1,"personId":999,"minutes":"0:00"})
    assert period_starters_from_rows(rows,"0022400223") == {1:[100,101,102,103,104],2:[200,201,202,203,204]}
    rows[0]["minutes"]="0:00"
    with pytest.raises(ValueError,match="five"):
        period_starters_from_rows(rows,"0022400223")


def test_period_snapshot_rejects_foreign_game_ids():
    with pytest.raises(ValueError,match="game"):
        period_starters_from_rows([{"gameId":"0042400001","teamId":1,"personId":2,"minutes":"0:01"}],"0022400223")


def test_opening_substitutions_are_applied_once_to_pre_or_post_boundary_snapshots():
    events=[{'period':5,'clock':'PT05M00.00S','actionType':'substitution','subType':'out','personId':1,'teamId':10},
            {'period':5,'clock':'PT05M00.00S','actionType':'substitution','subType':'in','personId':6,'teamId':10},
            {'period':5,'clock':'PT05M00.00S','actionType':'period','subType':'start'}]
    before={10:[1,2,3,4,5],20:[7,8,9,10,11]}
    after={10:[2,3,4,5,6],20:[7,8,9,10,11]}
    assert apply_opening_substitutions(before,events,5)==after
    assert apply_opening_substitutions(after,events,5)==after
