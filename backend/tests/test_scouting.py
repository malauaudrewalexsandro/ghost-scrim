import pytest

from app.scouting import get_scouting

pytestmark = pytest.mark.usefixtures("sample_data")


def test_operator_only_on_full_buys():
    rounds = get_scouting(team="Bluehaven", map_name="Ascent")["rounds"]
    assert len(rounds) == 48
    assert all(r["buy"] == "Full" for r in rounds if r["operator"])
    assert all(len(r["players"]) == 5 for r in rounds)
