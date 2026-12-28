"""Operator, buy type and trades per round, from GRID data."""

from app import valorant_assets
from app.data import GAMES, POSITIONS, ROUNDS


def get_scouting(*, team: str, map_name: str) -> dict:
    games = {g["game_id"]: g for g in GAMES if team in (g["team_a"], g["team_b"]) and g["map"] == map_name}
    players: dict[tuple, list[str]] = {}
    for p in POSITIONS:
        if p["game_id"] in games and p["team"] == team:
            players.setdefault((p["game_id"], p["round_number"]), []).append(p["player"])
    rows = []
    for r in ROUNDS:
        game = games.get(r["game_id"])
        if not game:
            continue
        holder = r["operators"].get(team, {})
        rows.append({
            **{k: v for k, v in holder.items() if k != "player"},
            "operator": holder.get("player"),
            "match_id": r["game_id"], "round_number": r["round_number"],
            "buy": r["buys"][team], "traders": r["traders"][team],
            "players": players.get((r["game_id"], r["round_number"]), []),
            "side": r["team_a_side" if team == game["team_a"] else "team_b_side"],
        })
    art = valorant_assets.get_map(map_name) if rows else None
    return {"rounds": rows, "map_image": art["displayIcon"] if art else None}
