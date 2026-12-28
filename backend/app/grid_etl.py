"""Turn GRID series files into the records the API serves.

    python -m app.grid_etl --data ../../stl-hackathon-2026-grid-starter --team Cloud9

The output is derived GRID data: it is written to backend/data/, which must never be committed.
"""

import argparse
import csv
import io
import json
import math
import re
import string
import sys
from datetime import datetime
from pathlib import Path

import zstandard

from app import valorant_assets

OUTPUT = Path(__file__).resolve().parents[1] / "data" / "grid.json"
# Judgement calls, not game data. Average loadout value per player:
ECO_BELOW = 2000
FULL_FROM = 3900
TRADE_SECONDS = 5
SETUP_SECONDS = 10  # before this, players are still walking out of spawn
AGENT_NAMES = {"kayo": "KAY/O", "kay/o": "KAY/O"}
SIDES = {"attacker": "Attack", "defender": "Defense"}


def read_lines(path: Path):
    with path.open("rb") as raw:
        stream = zstandard.ZstdDecompressor().stream_reader(raw, read_across_frames=True)
        for line in io.TextIOWrapper(stream, encoding="utf-8"):
            yield json.loads(line)


def clean_team(name: str) -> str:
    return re.sub(r"\s*\(\d+\)$", "", name).strip()


def timestamp(text: str) -> float:
    return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp()


def cast_frame(record: dict) -> dict | None:
    if record.get("quality") != "gap_exceeded":
        return record.get("interpolated")
    frames = [f for f in (record.get("frame_before"), record.get("frame_after")) if f]
    return min(frames, key=lambda f: abs(f["offset_ms"]), default=None)


def nearest_callout(art: dict, x: float, y: float) -> tuple[str, str]:
    best = min(
        art.get("callouts") or [],
        key=lambda c: (c["location"]["x"] - x) ** 2 + (c["location"]["y"] - y) ** 2,
        default=None,
    )
    return (best["superRegionName"], best["regionName"]) if best else ("Unknown", "Unknown")


def skill_name(ability_id: str, official: dict[str, str]) -> str:
    """GRID ids such as 'frag-ment' to the in-game name, so ability icons match."""
    key = re.sub(r"[^a-z0-9]", "", ability_id.lower())
    return official.get(key) or string.capwords(ability_id.replace("-", " "))


def official_skills() -> dict[str, str]:
    agents = valorant_assets._fetch("agents?isPlayableCharacter=true") or []
    names = [a["displayName"] for agent in agents for a in agent.get("abilities") or []]
    return {re.sub(r"[^a-z0-9]", "", n.lower()): string.capwords(n) for n in names}


def replay(events_path: Path) -> dict:
    """game_id -> {map, patch, teams, rounds}. Only what each round needs is kept."""
    games: dict[str, dict] = {}
    for envelope in read_lines(events_path):
        at = timestamp(envelope["occurredAt"])
        for event in envelope["events"]:
            kind = event["type"]
            if kind == "series-!started-game":
                games.pop(event["target"]["id"], None)
                continue
            state = event.get("seriesState") or {}
            # A full state lists every map so far; the event belongs to the last one.
            for game_state in (state.get("games") or [])[-1:]:
                game = games.setdefault(game_state["id"], {"rounds": {}, "teams": {}, "current": None})
                if "map" in game_state:
                    game["map"] = game_state["map"]["name"].title()
                    game["patch"] = (game_state.get("titleVersion") or {}).get("name", "")
                if kind == "game-started-round":
                    number = int(event["target"]["id"].rsplit("-", 1)[1])
                    game["current"] = number
                    game["rounds"][number] = {"start": None, "players": {}, "kills": [], "casts": [],
                                              "sightings": {}, "plant": None, "winner": None, "end": None}
                current = game["rounds"].get(game["current"])
                if current is None:
                    continue
                for team in game_state.get("teams") or []:
                    if team.get("name"):
                        game["teams"][team["id"]] = clean_team(team["name"])
                    for player in team.get("players") or []:
                        spot = player.get("position")
                        if current["start"] is not None and spot and at - current["start"] >= SETUP_SECONDS:
                            current["sightings"].setdefault(player["id"], (at - current["start"], spot))
                if kind == "round-ended-freezetime":
                    current["start"] = at
                    current["sightings"].clear()
                    for team in game_state.get("teams") or []:
                        for player in team.get("players") or []:
                            items = (player.get("inventory") or {}).get("items") or []
                            current["players"][player["id"]] = {
                                "team_id": team["id"], "side": SIDES.get(team.get("side")),
                                "name": player["name"], "agent": (player.get("character") or {}).get("name", ""),
                                "loadout": player.get("loadoutValue") or 0,
                                "operator": any(i["id"] == "operator" for i in items),
                            }
                    continue
                actor = event["actor"]
                if kind == "player-used-ability":
                    # Buy-phase casts (trapwires, walls, alarm bots) count as second 0.
                    second = 0 if current["start"] is None else at - current["start"]
                    current["casts"].append({"id": event["id"], "player": actor["id"],
                                             "skill": event["target"]["id"], "second": second})
                    continue
                if current["start"] is None:
                    continue
                second = at - current["start"]
                if kind == "player-killed-player":
                    current["kills"].append((second, actor["id"], event["target"]["id"]))
                elif kind == "player-completed-plantBomb":
                    spot = (actor.get("state", {}).get("game") or {}).get("position")
                    if not spot:
                        spot = next((p.get("position") for t in game_state.get("teams") or []
                                     for p in t.get("players") or [] if p["id"] == actor["id"]), None)
                    current["plant"] = (second, spot)
                elif kind == "team-won-round":
                    current["winner"] = actor["id"]
                    current["end"] = second
    return games


def convert(series_id: str, games: dict, supplement: dict, started: dict, official: dict) -> list[dict]:
    """One record per map, with real team names and minimap coordinates."""
    out = []
    for game_id, game in games.items():
        rounds = {n: r for n, r in game["rounds"].items() if r["players"] and r["winner"]}
        art = valorant_assets.get_map(game.get("map", ""))
        if not rounds or not art:
            print(f"  skipped a map in series {series_id}: {'no rounds' if art else 'no map calibration'}")
            continue
        names = game["teams"]
        ids = sorted({p["team_id"] for r in rounds.values() for p in r["players"].values()})
        if len(ids) != 2:
            continue
        team_a, team_b = (names.get(i, i) for i in ids)
        record = {"started_at": started.get(game_id, ""), "series_id": series_id, "team_a": team_a,
                  "team_b": team_b, "map": game["map"], "patch": game["patch"],
                  "rounds": [], "positions": [], "casts": []}
        for number, r in sorted(rounds.items()):
            players = r["players"]
            sides = {p["team_id"]: p["side"] for p in players.values()}
            operators, traders = {}, {name: [] for name in (team_a, team_b)}
            for pid, p in players.items():
                team = names.get(p["team_id"], p["team_id"])
                agent = AGENT_NAMES.get(p["agent"], p["agent"].title())
                p["team"], p["agent_name"] = team, agent
                record["positions"].append({"round_number": number, "second": 0, "team": team,
                                            "player": p["name"], "agent": agent})
                if p["operator"] and team not in operators:
                    holder = {"player": p["name"]}
                    if pid in r["sightings"]:
                        second, spot = r["sightings"][pid]
                        x, y = valorant_assets.project(art, spot["x"], spot["y"])
                        area = nearest_callout(art, spot["x"], spot["y"])
                        holder.update(x=x, y=y, area=" ".join(area), second=int(second))
                    operators[team] = holder
            for when, killer, victim in r["kills"]:
                for later, avenger, target in r["kills"]:
                    if (target == killer and 0 <= later - when <= TRADE_SECONDS and avenger in players
                            and victim in players and players[avenger]["team_id"] == players[victim]["team_id"]):
                        traders[players[avenger]["team"]].append(players[avenger]["name"])
            plant_second, site = None, None
            if r["plant"] and r["plant"][1]:
                plant_second = int(r["plant"][0])
                site = nearest_callout(art, r["plant"][1]["x"], r["plant"][1]["y"])[0]
            buys = {}
            for team_id in ids:
                loadouts = [p["loadout"] for p in players.values() if p["team_id"] == team_id]
                average = sum(loadouts) / len(loadouts)
                buys[names.get(team_id, team_id)] = (
                    "Pistol" if number in (1, 13) else "Eco" if average < ECO_BELOW
                    else "Full" if average >= FULL_FROM else "Force")
            record["rounds"].append({
                "round_number": number, "team_a_side": sides[ids[0]], "team_b_side": sides[ids[1]],
                "winner": names.get(r["winner"], r["winner"]), "spike_plant_second": plant_second,
                "plant_site": site, "round_duration_second": int(r["end"]),
                "buys": buys, "operators": operators, "traders": traders,
            })
            for cast in r["casts"]:
                player = players.get(cast["player"])
                frame = cast_frame(supplement[cast["id"]]) if cast["id"] in supplement else None
                if not player or not frame:
                    continue
                spot, view = frame["position"], frame["view"]
                x, y = valorant_assets.project(art, spot["x"], spot["y"])
                aim_x, aim_y = valorant_assets.project(art, spot["x"] + view["x"] * 100, spot["y"] + view["y"] * 100)
                record["casts"].append({
                    "cast_id": cast["id"], "round_number": number, "second": int(cast["second"]),
                    "team": player["team"], "player": player["name"], "agent": player["agent_name"],
                    "skill": skill_name(cast["skill"], official),
                    "area": nearest_callout(art, spot["x"], spot["y"]),
                    "x": round(x, 4), "y": round(y, 4),
                    "direction": round(math.degrees(math.atan2(aim_y - y, aim_x - x))) % 360,
                })
        out.append(record)
    return out


def select_series(data: Path, teams: list[str]) -> dict[str, dict[str, str]]:
    """series_id -> {game_id: started_at} for valid VALORANT series of these teams."""
    wanted = {t.casefold() for t in teams}
    chosen: dict[str, dict[str, str]] = {}
    with (data / "meta" / "games.csv").open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            names = {clean_team(row["team1_name"]).casefold(), clean_team(row["team2_name"]).casefold()}
            if row["title"] == "val" and row["session_valid"] == "True" and names & wanted:
                chosen.setdefault(row["series_id"], {})[row["game_id"]] = row["started_at"]
    return chosen


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True, help="folder of the GRID starter repository")
    parser.add_argument("--team", action="append", required=True, help="exact team name, repeatable")
    parser.add_argument("--limit", type=int, help="only the newest N series")
    args = parser.parse_args()

    series = select_series(args.data, args.team)
    if not series:
        sys.exit("No VALORANT series for those team names. Check meta/teams.csv.")
    newest = sorted(series, key=lambda s: max(series[s].values()), reverse=True)[: args.limit]

    official = official_skills()
    maps = []
    for i, series_id in enumerate(newest, 1):
        events = args.data / "val" / f"events_{series_id}_grid.jsonl.zst"
        extra = args.data / "val-ability-supplements" / f"{series_id}.jsonl.zst"
        if not events.exists() or not extra.exists():
            print(f"[{i}/{len(newest)}] {series_id}: file missing, skipped")
            continue
        print(f"[{i}/{len(newest)}] {series_id}")
        supplement = {r["grid_event_id"]: r for r in read_lines(extra) if r.get("grid_event_id")}
        maps += convert(series_id, replay(events), supplement, series[series_id], official)

    if not maps:
        sys.exit("Nothing was converted. Is valorant-api.com reachable?")
    result = {"games": [], "rounds": [], "positions": [], "casts": []}
    for number, record in enumerate(sorted(maps, key=lambda m: m["started_at"]), 1):
        game_id = f"M{number:03d}"  # oldest first, so a larger ID is a newer map
        result["games"].append({"game_id": game_id, **{k: record[k] for k in
                                ("series_id", "team_a", "team_b", "map", "patch", "started_at")}})
        for key in ("rounds", "positions", "casts"):
            result[key] += [{"game_id": game_id, **row} for row in record[key]]
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(result), encoding="utf-8")
    print(f"{len(result['games'])} maps, {len(result['rounds'])} rounds, {len(result['casts'])} casts -> {OUTPUT}")


if __name__ == "__main__":
    main()
