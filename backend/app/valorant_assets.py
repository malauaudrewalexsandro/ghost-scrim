"""Map and agent art from valorant-api.com (unofficial community API, no key).

Fetched lazily and cached in memory. Every caller must cope with `None`/missing
art, so the app keeps working when the service is unreachable.
"""

import json
import os
import time
from urllib.request import Request, urlopen

API_URL = os.environ.get("VALORANT_API_URL", "https://valorant-api.com/v1")
MEDIA_URL = "https://media.valorant-api.com"
RETRY_SECONDS = 60
TTL_SECONDS = 6 * 60 * 60

# Portraits have stable URLs, so they work even if the metadata request fails.
AGENT_IDS = {
    "Astra": "41fb69c1-4189-7b37-f117-bcaf1e96f1bf",
    "Cypher": "117ed9e3-49f3-6512-3ccf-0cada7e3823b",
    "Jett": "add6443a-41bd-e414-f6ad-e58d267f4e95",
    "Killjoy": "1e58de9c-4950-5125-93e9-a0aee9f98746",
    "Omen": "8e253930-4c05-31dd-1b6c-968525494517",
    "Sage": "569fdd95-4d10-43ab-ca70-79becc718b46",
    "Skye": "6f2a04ca-43e0-be17-7f36-b3908627744d",
    "Sova": "320b2a48-4d9b-a075-30f1-1f93a9b638fa",
}

_cache: dict[str, tuple[float, list | None]] = {}


def _fetch(path: str) -> list | None:
    now = time.monotonic()
    cached = _cache.get(path)
    if cached and now < cached[0]:
        return cached[1]
    try:
        request = Request(f"{API_URL}/{path}", headers={"User-Agent": "ghost-scrim/0.1"})
        with urlopen(request, timeout=4) as response:
            data = json.load(response)["data"]
        _cache[path] = (now + TTL_SECONDS, data)
    except (OSError, ValueError, KeyError):
        data = cached[1] if cached else None
        _cache[path] = (now + RETRY_SECONDS, data)
    return data


def get_map(name: str) -> dict | None:
    for record in _fetch("maps") or []:
        if record.get("displayName") == name and record.get("displayIcon") and record.get("xMultiplier"):
            return record
    return None


def project(record: dict, game_x: float, game_y: float) -> tuple[float, float]:
    """Game coordinates to 0..1 minimap coordinates. Note the swapped axes."""
    return (
        game_y * record["xMultiplier"] + record["xScalarToAdd"],
        game_x * record["yMultiplier"] + record["yScalarToAdd"],
    )


def locate_callout(record: dict, area: tuple[str, str]) -> tuple[float, float] | None:
    """Minimap position of a callout.

    Callout names differ per map, so an unknown name maps to another callout in
    the same zone, always the same one for the same name.
    """
    zone, name = area
    callouts = {
        (item.get("superRegionName"), item.get("regionName")): item.get("location")
        for item in record.get("callouts") or []
    }
    location = callouts.get((zone, name))
    if not location:
        others = sorted(
            key for key in callouts if key[0] == zone and key[1] not in ("Lobby", "Spawn") and callouts[key]
        )
        if others:
            location = callouts[others[sum(map(ord, name)) % len(others)]]
    return project(record, location["x"], location["y"]) if location else None


def get_agent_art(names: list[str]) -> dict[str, dict]:
    records = {item.get("displayName"): item for item in _fetch("agents?isPlayableCharacter=true") or []}
    art = {}
    for name in names:
        record = records.get(name) or {}
        agent_id = AGENT_IDS.get(name)
        art[name] = {
            "icon": record.get("displayIcon")
            or (f"{MEDIA_URL}/agents/{agent_id}/displayicon.png" if agent_id else None),
            "abilities": {
                ability["displayName"].lower(): ability.get("displayIcon")
                for ability in record.get("abilities") or []
            },
        }
    return art
