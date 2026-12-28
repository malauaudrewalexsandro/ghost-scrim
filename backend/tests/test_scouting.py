from app.scouting import get_scouting


def test_operator_only_on_full_buys():
    rounds = get_scouting(team="Bluehaven", map_name="Ascent")["rounds"]
    assert len(rounds) == 48
    assert all(r["buy"] == "Full" for r in rounds if r["operator"])
