"""Records produced by app.grid_etl, or the small demo excerpt until the ETL has run."""

import json
import os
from pathlib import Path

_root = Path(__file__).resolve().parents[1]
_path = Path(os.environ.get("GRID_JSON", _root / "data" / "grid.json"))
IS_DEMO = not _path.exists()
if IS_DEMO:
    _path = _root / "demo" / "demo.json"
_data = json.loads(_path.read_text(encoding="utf-8")) if _path.exists() else {}

GAMES: list[dict] = _data.get("games", [])
ROUNDS: list[dict] = _data.get("rounds", [])
POSITIONS: list[dict] = _data.get("positions", [])
ABILITY_CASTS: list[dict] = _data.get("casts", [])
