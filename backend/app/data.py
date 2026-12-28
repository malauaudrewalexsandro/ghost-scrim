"""Records produced by app.grid_etl. Empty until the ETL has run."""

import json
import os
from pathlib import Path

_path = Path(os.environ.get("GRID_JSON", Path(__file__).resolve().parents[1] / "data" / "grid.json"))
_data = json.loads(_path.read_text(encoding="utf-8")) if _path.exists() else {}

GAMES: list[dict] = _data.get("games", [])
ROUNDS: list[dict] = _data.get("rounds", [])
POSITIONS: list[dict] = _data.get("positions", [])
ABILITY_CASTS: list[dict] = _data.get("casts", [])
