import pytest

from app.tells import CUTOFF, get_tells

pytestmark = pytest.mark.usefixtures("sample_data")


def test_tells_counts_match_evidence():
    result = get_tells(team="Bluehaven", map_name="Ascent")
    assert result["total_rounds"] == 24
    assert result["tells"]
    for tell in result["tells"]:
        assert tell["rounds"] == len(tell["evidence"])
        assert tell["hits"] == sum(r["hit"] for r in tell["evidence"])
        assert tell["low_sample"] == (tell["rounds"] < 10)
        assert tell["range"][0] <= tell["hits"] / tell["rounds"] <= tell["range"][1]
        for row in tell["evidence"]:
            assert all(c["second"] <= CUTOFF for c in row["casts"])
            assert row["plant_second"] > CUTOFF


def test_unknown_team_is_empty():
    result = get_tells(team="Nobody", map_name="Ascent")
    assert result["total_rounds"] == 0 and result["tells"] == []
