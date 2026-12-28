from collections import defaultdict
from math import floor

from app import valorant_assets
from app.data import ABILITY_CASTS, GAMES, POSITIONS, ROUNDS

GRID_SIZE = 8
MAX_SECOND = 120


def get_utility_map_filters() -> dict[str, object]:
    agents = sorted({position["agent"] for position in POSITIONS})
    roster: dict[str, dict[str, dict[str, object]]] = defaultdict(dict)
    for position in POSITIONS:
        roster[position["team"]][position["player"]] = {
            "player": position["player"],
            "agent": position["agent"],
            "skills": set(),
        }
    for cast in ABILITY_CASTS:
        roster[cast["team"]][cast["player"]]["skills"].add(cast["skill"])

    return {
        "teams": sorted({team for game in GAMES for team in (game["team_a"], game["team_b"])}),
        "maps": sorted({game["map"] for game in GAMES}),
        "sides": ["Attack", "Defense"],
        "agents": agents,
        "players": sorted({position["player"] for position in POSITIONS}),
        "skills": sorted({cast["skill"] for cast in ABILITY_CASTS}),
        "patches": sorted({game["patch"] for game in GAMES}),
        "team_maps": {
            team: sorted({game["map"] for game in GAMES if team in (game["team_a"], game["team_b"])})
            for team in roster
        },
        "roster": {
            team: [{**entry, "skills": sorted(entry["skills"])} for entry in players.values()]
            for team, players in roster.items()
        },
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
            or (skill is not None and cast["skill"] != skill)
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