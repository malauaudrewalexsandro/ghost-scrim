from collections import Counter, defaultdict
from math import floor

from app import valorant_assets
from app.data import ABILITY_CASTS, GAMES, IS_DEMO, POSITIONS, ROUNDS

GRID_SIZE = 8
MAX_SECOND = 120
# Utility that stays on the map, most important first: trapwire, alarm bot, walls, other traps.
SETUP_SKILLS = [
    "Trapwire", "Alarmbot",
    "Barrier Orb", "Toxic Screen", "Shear", "Blaze", "High Tide",
    "Sonic Sensor", "Trademark", "Cyber Cage", "Turret", "Nanoswarm", "Spycam", "Razorvine", "Arc Rose",
    "Barrier Mesh",
]
# Then recon, smoke and flash. Everything else follows alphabetically.
SKILL_ORDER = SETUP_SKILLS + [
    "Recon Bolt", "Owl Drone", "Haunt", "Trailblazer",
    "Dark Cover", "Stars", "Poison Cloud", "Sky Smoke", "Cloudburst", "Ruse", "Cove", "Nebula Dissipate",
    "Flashpoint", "Guiding Light", "Blindside", "Curveball", "Flash/drive", "Paranoia",
]
SETUP = "Setup utility"  # skill filter value meaning any of SETUP_SKILLS


def get_utility_map_filters() -> dict[str, object]:
    agents = sorted({position["agent"] for position in POSITIONS})
    # A player changes agent between maps, so abilities are kept per map, patch and agent.
    games = {game["game_id"]: game for game in GAMES}
    picks: dict[tuple[str, str, str, str, str], set[str]] = {}
    for position in POSITIONS:
        game = games[position["game_id"]]
        key = (position["team"], game["map"], game["patch"], position["player"], position["agent"])
        picks.setdefault(key, set())
    for cast in ABILITY_CASTS:
        game = games[cast["game_id"]]
        key = (cast["team"], game["map"], game["patch"], cast["player"], cast["agent"])
        picks.setdefault(key, set()).add(cast["skill"])

    roster: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for (team, map_name, patch, player, agent), skills in sorted(picks.items()):
        roster[team][map_name].append(
            {"player": player, "agent": agent, "patch": patch, "skills": sorted(skills)}
        )

    # Most maps first, so every menu opens on the team and map with the most data.
    played: dict[str, Counter] = defaultdict(Counter)
    for game in GAMES:
        for team in (game["team_a"], game["team_b"]):
            played[team][game["map"]] += 1
    dates = sorted(game["started_at"][:10] for game in GAMES if game.get("started_at"))

    return {
        "teams": sorted(played, key=lambda team: (-sum(played[team].values()), team)),
        "data": {"demo": IS_DEMO, "maps": len(GAMES), "from": dates[0] if dates else None,
                 "to": dates[-1] if dates else None},
        "setup_skills": SETUP_SKILLS,
        "skill_order": SKILL_ORDER,
        "maps": sorted({game["map"] for game in GAMES}),
        "sides": ["Attack", "Defense"],
        "agents": agents,
        "players": sorted({position["player"] for position in POSITIONS}),
        "skills": sorted({cast["skill"] for cast in ABILITY_CASTS}),
        "patches": sorted({game["patch"] for game in GAMES}),
        "team_maps": {
            team: sorted(maps, key=lambda name: (-maps[name], name))
            for team, maps in played.items()
        },
        "roster": {team: dict(maps) for team, maps in roster.items()},
        "agent_art": valorant_assets.get_agent_art(agents),
    }


def _cell_coordinates(x: float, y: float) -> tuple[int, int]:
    cell_x = min(floor(x * GRID_SIZE), GRID_SIZE - 1)
    cell_y = min(floor(y * GRID_SIZE), GRID_SIZE - 1)
    return cell_x, cell_y


def get_utility_map(
    *,
    team: str,
    map_name: str,
    side: str | None = None,
    agent: str | None = None,
    player: str | None = None,
    skill: str | None = None,
    patch: str | None = None,
    second: int = MAX_SECOND,
) -> dict[str, object]:
    matching_games = {
        game["game_id"]: game
        for game in GAMES
        if team in (game["team_a"], game["team_b"])
        and game["map"] == map_name
        and (patch is None or game["patch"] == patch)
    }

    participating_positions: dict[tuple[str, int], list[dict[str, object]]] = defaultdict(list)
    for position in POSITIONS:
        if position["game_id"] in matching_games and position["team"] == team:
            key = (position["game_id"], position["round_number"])
            participating_positions[key].append(position)

    eligible_rounds: dict[tuple[str, int], dict[str, object]] = {}
    for round_record in ROUNDS:
        game = matching_games.get(round_record["game_id"])
        if game is None:
            continue

        if team == game["team_a"]:
            team_side = round_record["team_a_side"]
        else:
            team_side = round_record["team_b_side"]
        if side is not None and team_side != side:
            continue

        key = (round_record["game_id"], round_record["round_number"])
        if player is not None or agent is not None:
            participants = participating_positions.get(key, [])
            if not any(
                (player is None or position["player"] == player)
                and (agent is None or position["agent"] == agent)
                for position in participants
            ):
                continue
        eligible_rounds[key] = round_record

    map_record = valorant_assets.get_map(map_name)
    filtered_casts = []
    timeline = []
    for cast in ABILITY_CASTS:
        key = (cast["game_id"], cast["round_number"])
        if (
            key not in eligible_rounds
            or cast["team"] != team
            or (player is not None and cast["player"] != player)
            or (agent is not None and cast["agent"] != agent)
            or (skill == SETUP and cast["skill"] not in SETUP_SKILLS)
            or (skill not in (None, SETUP) and cast["skill"] != skill)
        ):
            continue
        timeline.append(cast["second"])
        if cast["second"] > second:
            continue

        game = matching_games[cast["game_id"]]
        cell_x, cell_y = _cell_coordinates(cast["x"], cast["y"])
        filtered_casts.append(
            {
                **cast,
                "match_id": cast["game_id"],
                "series_id": game["series_id"],
                "map": game["map"],
                "patch": game["patch"],
                "team_side": (
                    eligible_rounds[key]["team_a_side"]
                    if team == game["team_a"]
                    else eligible_rounds[key]["team_b_side"]
                ),
                "cell_id": f"{cell_x}-{cell_y}",
                "cell_x": cell_x,
                "cell_y": cell_y,
            }
        )

    cells_by_id: dict[str, dict[str, object]] = {}
    rounds_by_cell: dict[str, set[tuple[str, int]]] = defaultdict(set)
    for cast in filtered_casts:
        cell_id = cast["cell_id"]
        if cell_id not in cells_by_id:
            cells_by_id[cell_id] = {
                "cell_id": cell_id,
                "cell_x": cast["cell_x"],
                "cell_y": cast["cell_y"],
                "x": 0.0,
                "y": 0.0,
                "cast_count": 0,
                "rounds_with_cast": 0,
                "total_rounds": len(eligible_rounds),
            }
        cell = cells_by_id[cell_id]
        cell["cast_count"] += 1
        # Marker sits at the mean cast position, so it stays on walkable floor.
        cell["x"] += (cast["x"] - cell["x"]) / cell["cast_count"]
        cell["y"] += (cast["y"] - cell["y"]) / cell["cast_count"]
        rounds_by_cell[cell_id].add((cast["game_id"], cast["round_number"]))

    for cell_id, cell in cells_by_id.items():
        cell["rounds_with_cast"] = len(rounds_by_cell[cell_id])

    evidence = [
        {
            "cast_id": cast["cast_id"],
            "match_id": cast["match_id"],
            "series_id": cast["series_id"],
            "round_number": cast["round_number"],
            "player": cast["player"],
            "agent": cast["agent"],
            "skill": cast["skill"],
            "second": cast["second"],
            "team_side": cast["team_side"],
            "x": cast["x"],
            "y": cast["y"],
            "direction": cast["direction"],
            "cell_id": cast["cell_id"],
        }
        for cast in filtered_casts
    ]

    return {
        "filters": {
            "team": team,
            "map": map_name,
            "side": side,
            "agent": agent,
            "player": player,
            "skill": skill,
            "patch": patch,
            "second": second,
        },
        "total_rounds": len(eligible_rounds),
        "max_second": MAX_SECOND,
        "map_image": map_record["displayIcon"] if map_record else None,
        "timeline": sorted(timeline),
        "cells": sorted(cells_by_id.values(), key=lambda cell: cell["cell_id"]),
        "casts": filtered_casts,
        "evidence": evidence,
    }