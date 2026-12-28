"""Synthetic Utility Map sample data; it is not sourced from GRID or match data.

Everything is generated from a fixed seed, so results are identical on every run.
"""

import random

ROSTERS = {
    "Bluehaven": [("Cade", "Cypher"), ("Sol", "Sova"), ("Luma", "Sage"), ("Pax", "Omen"), ("Zed", "Jett")],
    "Redwood": [("Kite", "Killjoy"), ("Aria", "Astra"), ("Nox", "Sova"), ("Rei", "Skye"), ("Juno", "Jett")],
    "Goldcrest": [("Moss", "Cypher"), ("Tarn", "Killjoy"), ("Vex", "Omen"), ("Iris", "Skye"), ("Bex", "Jett")],
}

# agent -> (skill, typical cast second on defense, on attack, chance per round)
HABITS = {
    "Cypher": [("Trapwire", 4, 40, 0.85), ("Cyber Cage", 24, 34, 0.45), ("Spycam", 8, 46, 0.5)],
    "Killjoy": [("ALARMBOT", 5, 38, 0.8), ("TURRET", 6, 42, 0.8), ("Nanoswarm", 22, 55, 0.5)],
    "Sova": [("Recon Bolt", 18, 27, 0.75), ("Shock Bolt", 42, 58, 0.35)],
    "Sage": [("Barrier Orb", 3, 35, 0.8), ("Slow Orb", 27, 50, 0.45)],
    "Omen": [("Dark Cover", 21, 29, 0.85), ("Paranoia", 36, 41, 0.35)],
    "Astra": [("Nebula", 20, 30, 0.8), ("Gravity Well", 35, 44, 0.45)],
    "Skye": [("Guiding Light", 23, 31, 0.65), ("Trailblazer", 16, 26, 0.4)],
    "Jett": [("Cloudburst", 25, 33, 0.55), ("Updraft", 14, 39, 0.35)],
}

# Areas are (site letter or "Mid", callout name). The backend turns them into
# minimap coordinates with the map's own callouts and calibration; the x/y
# pairs are only used for the schematic view when map art is unavailable.
AREAS = {
    ("A", "Site"): (0.24, 0.24),
    ("A", "Main"): (0.20, 0.55),
    ("B", "Site"): (0.76, 0.24),
    ("B", "Main"): (0.80, 0.55),
    ("Mid", "Market"): (0.56, 0.42),
    ("Mid", "Courtyard"): (0.45, 0.55),
    ("A", "Rafters"): (0.12, 0.34),
    ("A", "Garden"): (0.32, 0.40),
    ("B", "Lane"): (0.88, 0.38),
    ("B", "Boat House"): (0.68, 0.38),
    ("Mid", "Catwalk"): (0.38, 0.34),
    ("Mid", "Pizza"): (0.52, 0.70),
}

# game_id, series_id, team_a, team_b, map, patch, winner
_GAMES = [
    ("sample-match-001", "sample-series-001", "Bluehaven", "Redwood", "Ascent", "10.01", "Bluehaven"),
    ("sample-match-002", "sample-series-002", "Redwood", "Goldcrest", "Bind", "10.02", "Goldcrest"),
    ("sample-match-003", "sample-series-003", "Goldcrest", "Bluehaven", "Ascent", "10.02", "Goldcrest"),
]
GAMES = [
    dict(zip(("game_id", "series_id", "team_a", "team_b", "map", "patch", "winner"), row))
    for row in _GAMES
]


def _build() -> tuple[list[dict], list[dict], list[dict]]:
    rng = random.Random(9)
    rounds, positions, casts = [], [], []
    for game in GAMES:
        for number in range(1, 25):
            a_side = "Attack" if number <= 12 else "Defense"
            sides = {game["team_a"]: a_side, game["team_b"]: "Defense" if a_side == "Attack" else "Attack"}
            rounds.append(
                {
                    "game_id": game["game_id"],
                    "round_number": number,
                    "team_a_side": sides[game["team_a"]],
                    "team_b_side": sides[game["team_b"]],
                    "winner": rng.choice([game["team_a"], game["team_b"]]),
                    "spike_plant_second": rng.choice([None, rng.randint(35, 70)]),
                    "round_duration_second": rng.randint(70, 105),
                }
            )
            for team, side in sides.items():
                for index, (player, agent) in enumerate(ROSTERS[team]):
                    positions.append(
                        {
                            "position_id": f"position-{game['game_id']}-{number}-{player}",
                            "game_id": game["game_id"],
                            "round_number": number,
                            "second": 0,
                            "team": team,
                            "player": player,
                            "agent": agent,
                            "x": 0.5,
                            "y": 0.5,
                        }
                    )
                    for skill_index, (skill, defense_second, attack_second, chance) in enumerate(HABITS[agent]):
                        if rng.random() > chance:
                            continue
                        # Each player has a favourite area per side and skill, and sometimes breaks it.
                        areas = list(AREAS)
                        favourite = areas[(index * 5 + skill_index * 3 + 6 * (side == "Attack")) % len(areas)]
                        area = favourite if rng.random() < 0.82 else rng.choice(areas)
                        base_x, base_y = AREAS[area]
                        usual = defense_second if side == "Defense" else attack_second
                        casts.append(
                            {
                                "cast_id": f"cast-{len(casts) + 1:04d}",
                                "game_id": game["game_id"],
                                "round_number": number,
                                "second": max(1, min(120, usual + rng.randint(-3, 9))),
                                "team": team,
                                "player": player,
                                "agent": agent,
                                "skill": skill,
                                "area": area,
                                "x": round(base_x + rng.uniform(-0.012, 0.012), 4),
                                "y": round(base_y + rng.uniform(-0.012, 0.012), 4),
                                "direction": (index * 70 + skill_index * 40 + rng.randint(-20, 20)) % 360,
                            }
                        )
    return rounds, positions, casts


ROUNDS, POSITIONS, ABILITY_CASTS = _build()
