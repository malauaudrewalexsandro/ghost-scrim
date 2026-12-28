import re

import pytest
from fastapi import HTTPException

from app import db, store


def test_every_collection_matches_a_migrated_table():
    schema = "\n".join(path.read_text(encoding="utf-8") for path in sorted(db.MIGRATIONS.glob("*.sql")))
    for collection in store.COLLECTIONS.values():
        table = re.search(rf"CREATE TABLE {collection.table} \((.*?)\n\);", schema, re.S)
        assert table, collection.table
        columns = {line.split()[0] for line in table.group(1).strip().splitlines()}
        assert {"id", "owner_id", "created_at", "updated_at", *collection.model.model_fields} <= columns


def test_unknown_collection_and_bad_rows_are_rejected():
    with pytest.raises(HTTPException) as unknown:
        store.find("users")
    assert unknown.value.status_code == 404

    boards = store.COLLECTIONS["boards"]
    for body in ({}, {"team": "A", "map": "Ascent", "second": 30, "players": [], "owner_id": "someone-else"}):
        with pytest.raises(HTTPException) as invalid:
            store.validate(boards, body)
        assert invalid.value.status_code == 422
