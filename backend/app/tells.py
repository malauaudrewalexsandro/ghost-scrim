"""Tells: early attack signals and the site that followed, from GRID data."""

from collections import Counter
from math import sqrt
from statistics import median

from app.data import GAMES, ROUNDS
from app.utility_map import get_utility_map

CUTOFF = 35  # seconds; a signal must be visible by then
MIN_SHOWN = 3
MIN_ENOUGH = 10
MIN_PERIOD = 5
SHIFT = 0.15


def _attack_rounds(team: str, map_name: str, patch: str | None) -> list[tuple[str, int]]:
    games = {
        g["game_id"]: g for g in GAMES
        if team in (g["team_a"], g["team_b"]) and g["map"] == map_name and patch in (None, g["patch"])
    }
    keys = []
    for r in ROUNDS:
        game = games.get(r["game_id"])
        if game and r["team_a_side" if team == game["team_a"] else "team_b_side"] == "Attack":
            keys.append((r["game_id"], r["round_number"]))
    return sorted(keys)


def _wilson(hits: int, n: int) -> list[float]:
    z, p = 1.96, hits / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return [round(max(0, centre - half), 3), round(min(1, centre + half), 3)]


def _share(keys, plants, site) -> float:
    return sum(plants[k][0] == site for k in keys) / len(keys)


def _top_site(keys, plants) -> str:
    return Counter(plants[k][0] for k in keys).most_common(1)[0][0]


def get_tells(*, team: str, map_name: str, patch: str | None = None) -> dict:
    planted = {(r["game_id"], r["round_number"]): r for r in ROUNDS
               if r["plant_site"] and r["spike_plant_second"] > CUTOFF}
    # Only rounds with a plant after the cutoff: otherwise there is nothing left to predict.
    rounds = [k for k in _attack_rounds(team, map_name, patch) if k in planted]
    early = get_utility_map(team=team, map_name=map_name, side="Attack", patch=patch, second=CUTOFF)
    by_round = {key: [] for key in rounds}
    for cast in early["casts"]:
        key = (cast["game_id"], cast["round_number"])
        if key in by_round:
            by_round[key].append(cast)
    plants = {k: (planted[k]["plant_site"], planted[k]["spike_plant_second"]) for k in rounds}

    signals: dict[str, set] = {}
    for key, casts in by_round.items():
        signals.setdefault(f"{planted[key]['buys'][team]} buy", set()).add(key)
        if team in planted[key]["operators"]:
            signals.setdefault("Operator bought", set()).add(key)
        for c in casts:
            signals.setdefault(f"{c['skill']} at {c['area'][0]} {c['area'][1]}", set()).add(key)
        if not any(c["area"][0] == "Mid" for c in casts):
            signals.setdefault("No ability used in Mid", set()).add(key)

    latest = max((key[0] for key in rounds), default=None)
    tells = []
    for name, matched in signals.items():
        keys = sorted(matched)
        n = len(keys)
        if n < MIN_SHOWN:
            continue
        site = _top_site(keys, plants)
        hits = sum(plants[k][0] == site for k in keys)
        old = [k for k in keys if k[0] != latest]
        new = [k for k in keys if k[0] == latest]
        holdout, changing = None, False
        if old and new:
            past_site = _top_site(old, plants)
            holdout = {"site": past_site, "hits": sum(plants[k][0] == past_site for k in new), "rounds": len(new)}
            if min(len(old), len(new)) >= MIN_PERIOD:
                changing = abs(_share(new, plants, site) - _share(old, plants, site)) >= SHIFT
        tells.append({
            "id": name,
            "signal": name,
            "site": site,
            "hits": hits,
            "rounds": n,
            "usual": round(_share(rounds, plants, site), 3),
            "range": _wilson(hits, n),
            "plant_second": int(median(plants[k][1] for k in keys if plants[k][0] == site)),
            "low_sample": n < MIN_ENOUGH,
            "changing": changing,
            "newer_match": holdout,
            "evidence": [
                {
                    "match_id": k[0],
                    "round_number": k[1],
                    "site": plants[k][0],
                    "plant_second": plants[k][1],
                    "hit": plants[k][0] == site,
                    "casts": by_round[k],
                }
                for k in keys
            ],
        })

    tells.sort(key=lambda t: (t["low_sample"], -(t["hits"] / t["rounds"] - t["usual"]), -t["rounds"]))
    return {"total_rounds": len(rounds), "cutoff": CUTOFF, "map_image": early["map_image"], "tells": tells}
