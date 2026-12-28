"""A tiny made-up feed. No GRID data belongs in the repository."""

from app import grid_etl

ART = {"xMultiplier": 0.0001, "yMultiplier": -0.0001, "xScalarToAdd": 0.5, "yScalarToAdd": 0.5,
       "callouts": [{"superRegionName": "A", "regionName": "Site", "location": {"x": 0, "y": 0}}]}


def envelope(second, kind, actor="p1", target="x", game=None):
    state = {"games": [{"id": "old", "teams": []}, {"id": "g", **(game or {})}]}
    return {"occurredAt": f"2025-01-01T00:00:{second:02d}Z",
            "events": [{"id": f"e{second}", "type": kind, "seriesState": state,
                        "actor": {"id": actor, "state": {}}, "target": {"id": target}}]}


def team(team_id, side, player, operator):
    items = [{"id": "operator"}] if operator else []
    return {"id": team_id, "name": f"Team {team_id} (1)", "side": side, "players": [
        {"id": player, "name": player, "character": {"name": "kayo"}, "loadoutValue": 4500,
         "position": {"x": 0, "y": 0}, "inventory": {"items": items}}]}


def test_round_is_rebuilt_from_events(monkeypatch):
    both = {"map": {"name": "split"}, "teams": [team("1", "attacker", "p1", True), team("2", "defender", "p2", False)]}
    feed = [envelope(0, "game-started-round", target="round-1", game=both),
            envelope(5, "player-used-ability", target="trapwire", game=both),
            envelope(10, "round-ended-freezetime", game=both),
            envelope(25, "player-used-ability", target="frag-ment", game=both),
            envelope(30, "player-killed-player", actor="p2", target="p1"),
            envelope(40, "team-won-round", actor="2")]
    monkeypatch.setattr(grid_etl, "read_lines", lambda _: iter(feed))
    monkeypatch.setattr(grid_etl.valorant_assets, "get_map", lambda _: ART)
    frame = {"position": {"x": 0, "y": 0}, "view": {"x": 1, "y": 0}}
    supplement = {e: {"quality": "ok", "interpolated": frame} for e in ("e5", "e25")}
    games = grid_etl.replay(None)
    assert list(games) == ["g"]  # the finished map listed first is left alone
    [record] = grid_etl.convert("s", games, supplement, {}, {"fragment": "Frag/Ment"})
    [round_] = record["rounds"]
    assert round_["winner"] == "Team 2" and round_["buys"]["Team 1"] == "Pistol"
    assert round_["operators"]["Team 1"]["second"] == 15
    assert [(c["skill"], c["second"]) for c in record["casts"]] == [("Trapwire", 0), ("Frag/Ment", 15)]
    assert record["casts"][0]["agent"] == "KAY/O"
