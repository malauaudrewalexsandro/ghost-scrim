"""Synthetic Utility Map fixture; it is not sourced from GRID or match data."""

GAMES = [
    {
        "game_id": "sample-match-001",
        "series_id": "sample-series-001",
        "team_a": "Redwood",
        "team_b": "Bluehaven",
        "map": "Ascent",
        "patch": "10.01",
        "winner": "Redwood",
    },
    {
        "game_id": "sample-match-002",
        "series_id": "sample-series-002",
        "team_a": "Redwood",
        "team_b": "Goldcrest",
        "map": "Bind",
        "patch": "10.02",
        "winner": "Goldcrest",
    },
]

ROSTERS = {
    "Redwood": [
        {"player": "Aria", "agent": "Astra"},
        {"player": "Juno", "agent": "Jett"},
    ],
    "Bluehaven": [
        {"player": "Sol", "agent": "Sova"},
        {"player": "Luma", "agent": "Sage"},
    ],
    "Goldcrest": [
        {"player": "Vex", "agent": "Omen"},
        {"player": "Iris", "agent": "Skye"},
    ],
}

ROSTER_COORDINATES = {
    "Aria": (0.25, 0.35),
    "Juno": (0.72, 0.25),
    "Sol": (0.62, 0.60),
    "Luma": (0.54, 0.70),
    "Vex": (0.35, 0.52),
    "Iris": (0.78, 0.64),
}

ROUNDS = [
    {
        "game_id": "sample-match-001",
        "round_number": 1,
        "team_a_side": "Attack",
        "team_b_side": "Defense",
        "winner": "Redwood",
        "spike_plant_second": 47,
        "round_duration_second": 82,
    },
    {
        "game_id": "sample-match-001",
        "round_number": 2,
        "team_a_side": "Attack",
        "team_b_side": "Defense",
        "winner": "Bluehaven",
        "spike_plant_second": None,
        "round_duration_second": 51,
    },
    {
        "game_id": "sample-match-001",
        "round_number": 3,
        "team_a_side": "Defense",
        "team_b_side": "Attack",
        "winner": "Bluehaven",
        "spike_plant_second": 39,
        "round_duration_second": 74,
    },
    {
        "game_id": "sample-match-001",
        "round_number": 4,
        "team_a_side": "Defense",
        "team_b_side": "Attack",
        "winner": "Redwood",
        "spike_plant_second": 55,
        "round_duration_second": 91,
    },
    {
        "game_id": "sample-match-002",
        "round_number": 1,
        "team_a_side": "Attack",
        "team_b_side": "Defense",
        "winner": "Goldcrest",
        "spike_plant_second": 43,
        "round_duration_second": 78,
    },
    {
        "game_id": "sample-match-002",
        "round_number": 2,
        "team_a_side": "Defense",
        "team_b_side": "Attack",
        "winner": "Redwood",
        "spike_plant_second": None,
        "round_duration_second": 63,
    },
]

POSITIONS = [
    {
        "position_id": f"position-{round_record['game_id']}-{round_record['round_number']}-{participant['player']}",
        "game_id": round_record["game_id"],
        "round_number": round_record["round_number"],
        "second": 0,
        "team": team,
        **participant,
        "x": ROSTER_COORDINATES[participant["player"]][0],
        "y": ROSTER_COORDINATES[participant["player"]][1],
    }
    for round_record in ROUNDS
    for game in GAMES
    if game["game_id"] == round_record["game_id"]
    for team in (game["team_a"], game["team_b"])
    for participant in ROSTERS[team]
]

ABILITY_CASTS = [
    {
        "cast_id": "cast-001",
        "game_id": "sample-match-001",
        "round_number": 1,
        "second": 12,
        "team": "Redwood",
        "player": "Aria",
        "agent": "Astra",
        "skill": "Nebula",
        "x": 0.28,
        "y": 0.36,
        "direction": 45,
    },
    {
        "cast_id": "cast-002",
        "game_id": "sample-match-001",
        "round_number": 1,
        "second": 20,
        "team": "Redwood",
        "player": "Aria",
        "agent": "Astra",
        "skill": "Gravity Well",
        "x": 0.28,
        "y": 0.36,
        "direction": 120,
    },
    {
        "cast_id": "cast-003",
        "game_id": "sample-match-001",
        "round_number": 1,
        "second": 18,
        "team": "Redwood",
        "player": "Juno",
        "agent": "Jett",
        "skill": "Cloudburst",
        "x": 0.72,
        "y": 0.25,
        "direction": 270,
    },
    {
        "cast_id": "cast-004",
        "game_id": "sample-match-001",
        "round_number": 3,
        "second": 30,
        "team": "Bluehaven",
        "player": "Sol",
        "agent": "Sova",
        "skill": "Recon Bolt",
        "x": 0.62,
        "y": 0.60,
        "direction": 225,
    },
    {
        "cast_id": "cast-005",
        "game_id": "sample-match-001",
        "round_number": 4,
        "second": 14,
        "team": "Redwood",
        "player": "Juno",
        "agent": "Jett",
        "skill": "Updraft",
        "x": 0.54,
        "y": 0.70,
        "direction": 90,
    },
    {
        "cast_id": "cast-006",
        "game_id": "sample-match-002",
        "round_number": 1,
        "second": 22,
        "team": "Redwood",
        "player": "Aria",
        "agent": "Astra",
        "skill": "Nebula",
        "x": 0.34,
        "y": 0.48,
        "direction": 180,
    },
    {
        "cast_id": "cast-007",
        "game_id": "sample-match-002",
        "round_number": 2,
        "second": 35,
        "team": "Goldcrest",
        "player": "Iris",
        "agent": "Skye",
        "skill": "Guiding Light",
        "x": 0.78,
        "y": 0.64,
        "direction": 315,
    },
]