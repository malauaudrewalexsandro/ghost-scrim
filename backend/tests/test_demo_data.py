from app import utility_map
from app.demo_data import excerpt

GAMES = [{"game_id": f"M{n:03d}", "series_id": f"27{n}", "team_a": "Alpha", "team_b": "Beta", "map": name,
          "patch": "10.01", "started_at": f"2025-01-0{n}T10:00:00Z"}
         for n, name in ((1, "Ascent"), (2, "Ascent"), (3, "Bind"), (4, "Ascent"))]
DATA = {
    "games": GAMES,
    "rounds": [{"game_id": g["game_id"], "round_number": 1} for g in GAMES],
    "positions": [],
    "casts": [{"game_id": g["game_id"], "cast_id": "grid-id", "x": 0.123456, "y": 0.5} for g in GAMES],
}


def test_excerpt_keeps_newest_maps_of_the_top_map_without_grid_ids():
    result = excerpt(DATA, ["Alpha"], 2)

    assert [g["started_at"] for g in result["games"]] == ["2025-01-02", "2025-01-04"]
    assert [g["series_id"] for g in result["games"]] == ["S1", "S2"]
    assert [r["game_id"] for r in result["rounds"]] == ["D001", "D002"]
    assert [(c["cast_id"], c["x"]) for c in result["casts"]] == [("c1", 0.123), ("c2", 0.123)]


def test_setup_utility_filter_keeps_only_placed_utility(monkeypatch):
    games = [{"game_id": "D001", "series_id": "S1", "team_a": "Alpha", "team_b": "Beta", "map": "Ascent",
              "patch": "10.01"}]
    casts = [{"game_id": "D001", "cast_id": skill, "round_number": 1, "second": 1, "team": "Alpha",
              "player": "Ann", "agent": "Cypher", "skill": skill, "x": 0.5, "y": 0.5, "direction": 0}
             for skill in ("Trapwire", "Dark Cover")]
    monkeypatch.setattr(utility_map, "GAMES", games)
    monkeypatch.setattr(utility_map, "ROUNDS",
                        [{"game_id": "D001", "round_number": 1, "team_a_side": "Defense", "team_b_side": "Attack"}])
    monkeypatch.setattr(utility_map, "ABILITY_CASTS", casts)
    monkeypatch.setattr(utility_map.valorant_assets, "get_map", lambda _: None)

    result = utility_map.get_utility_map(team="Alpha", map_name="Ascent", skill=utility_map.SETUP)

    assert [c["skill"] for c in result["casts"]] == ["Trapwire"]
