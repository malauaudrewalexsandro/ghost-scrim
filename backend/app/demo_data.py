"""Cut a small excerpt of data/grid.json, so the app runs from a fresh clone.

    python -m app.demo_data

The GRID starter licence (section 4b) allows only small excerpts needed to demonstrate the project,
so keep this small. The full data stays in backend/data/.
"""

import argparse
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "grid.json"
OUTPUT = ROOT / "demo" / "demo.json"
TEAMS = ["Cloud9", "Cloud9 GC"]
MAPS_PER_TEAM = 3


def excerpt(data: dict, teams: list[str], per_team: int) -> dict:
    """The newest maps of each team on its most played map, without GRID identifiers."""
    chosen: dict[str, dict] = {}
    for team in teams:
        games = [g for g in data["games"] if team in (g["team_a"], g["team_b"])]
        if not games:
            continue
        top_map = Counter(g["map"] for g in games).most_common(1)[0][0]
        newest = sorted((g for g in games if g["map"] == top_map), key=lambda g: g["started_at"])[-per_team:]
        chosen.update({g["game_id"]: g for g in newest})

    ordered = sorted(chosen.values(), key=lambda g: g["started_at"])
    ids = {g["game_id"]: f"D{number:03d}" for number, g in enumerate(ordered, 1)}
    series = {s: f"S{number}" for number, s in enumerate(dict.fromkeys(g["series_id"] for g in ordered), 1)}
    result = {"games": [{**g, "game_id": ids[g["game_id"]], "series_id": series[g["series_id"]],
                         "started_at": g["started_at"][:10]} for g in ordered]}
    for key in ("rounds", "positions", "casts"):
        result[key] = [{**row, "game_id": ids[row["game_id"]]} for row in data[key] if row["game_id"] in ids]
    result["casts"] = [{**c, "cast_id": f"c{number}", "x": round(c["x"], 3), "y": round(c["y"], 3)}
                       for number, c in enumerate(result["casts"], 1)]
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--team", action="append", help="exact team name, repeatable")
    parser.add_argument("--maps", type=int, default=MAPS_PER_TEAM, help="maps per team")
    args = parser.parse_args()

    result = excerpt(json.loads(SOURCE.read_text(encoding="utf-8")), args.team or TEAMS, args.maps)
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"{len(result['games'])} maps, {len(result['rounds'])} rounds, {len(result['casts'])} casts, "
          f"{OUTPUT.stat().st_size // 1024} KB -> {OUTPUT}")


if __name__ == "__main__":
    main()
