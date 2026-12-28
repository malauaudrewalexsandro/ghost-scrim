"""One create, read, update and delete API for every saved table.

To add a table: write a migration, a model below, and one line in COLLECTIONS.
Model field names must match the column names.
"""

from dataclasses import dataclass
from typing import Annotated, Any, Literal

import psycopg
from fastapi import APIRouter, Header, HTTPException
from psycopg import sql
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.db import connect

LIMIT = 200


class Row(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PlanItem(Row):
    source: str = Field(..., max_length=40)
    team: str | None = Field(None, max_length=60)
    map: str | None = Field(None, max_length=60)
    text: str = Field(..., max_length=2000)
    ref: str | None = Field(None, max_length=2000)
    data: dict[str, Any] = Field(default_factory=dict)


class Board(Row):
    team: str = Field(..., max_length=60)
    map: str = Field(..., max_length=60)
    second: int = Field(..., ge=0, le=120)
    players: list[dict[str, float]] = Field(..., min_length=1, max_length=5)


class QuizAttempt(Row):
    team: str = Field(..., max_length=60)
    map: str = Field(..., max_length=60)
    match_id: str = Field(..., max_length=100)
    round_number: int
    guess: str = Field(..., max_length=10)
    ai_guess: str = Field(..., max_length=10)
    answer: str = Field(..., max_length=10)


class CoachNote(Row):
    menu: str = Field(..., max_length=40)
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)
    mood: str | None = Field(None, max_length=20)


class Preference(Row):
    key: str = Field(..., max_length=60)
    value: str | int | float | bool | list[Any] | dict[str, Any]


@dataclass(frozen=True)
class Collection:
    table: str
    model: type[Row]
    json: tuple[str, ...] = ()
    # Saving again with the same value in this column updates the row instead of adding one.
    unique: str | None = None


COLLECTIONS = {
    "plan-items": Collection("plan_items", PlanItem, json=("data",), unique="ref"),
    "boards": Collection("round_lab_boards", Board, json=("players",)),
    "quiz-attempts": Collection("quiz_attempts", QuizAttempt),
    "coach-messages": Collection("coach_messages", CoachNote),
    "preferences": Collection("preferences", Preference, json=("value",), unique="key"),
}

Owner = Annotated[str, Header(alias="X-Workspace-Id", min_length=8, max_length=64)]

router = APIRouter(prefix="/store")


def find(name: str) -> Collection:
    if name not in COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    return COLLECTIONS[name]


def validate(collection: Collection, body: dict[str, Any]) -> dict[str, Any]:
    try:
        return collection.model.model_validate(body).model_dump()
    except ValidationError as error:
        detail = [{"field": list(e["loc"]), "message": e["msg"]} for e in error.errors()]
        raise HTTPException(status_code=422, detail=detail) from error


def adapt(collection: Collection, values: dict[str, Any]) -> list[Any]:
    return [Jsonb(value) if column in collection.json else value for column, value in values.items()]


def run(query: sql.Composable, params: list[Any]) -> list[dict[str, Any]]:
    try:
        with connect() as connection:
            rows = connection.execute(query, params).fetchall()
    except (KeyError, psycopg.Error) as error:
        raise HTTPException(status_code=503, detail="Database unavailable") from error
    for row in rows:
        row.pop("owner_id", None)
    return rows


@router.get("/{name}")
def list_rows(name: str, owner: Owner) -> list[dict[str, Any]]:
    """The newest rows, oldest first."""
    query = sql.SQL("SELECT * FROM {} WHERE owner_id = %s ORDER BY id DESC LIMIT %s").format(
        sql.Identifier(find(name).table))
    return run(query, [owner, LIMIT])[::-1]


@router.post("/{name}", status_code=201)
def create_row(name: str, body: dict[str, Any], owner: Owner) -> dict[str, Any]:
    collection = find(name)
    values = validate(collection, body)
    columns = ["owner_id", *values]
    query = sql.SQL("INSERT INTO {} ({}) VALUES ({})").format(
        sql.Identifier(collection.table),
        sql.SQL(", ").join(map(sql.Identifier, columns)),
        sql.SQL(", ").join(sql.Placeholder() * len(columns)),
    )
    if collection.unique:
        updates = [sql.SQL("{0} = EXCLUDED.{0}").format(sql.Identifier(column)) for column in values]
        query += sql.SQL(" ON CONFLICT (owner_id, {}) DO UPDATE SET {}, updated_at = now()").format(
            sql.Identifier(collection.unique), sql.SQL(", ").join(updates))
    return run(query + sql.SQL(" RETURNING *"), [owner, *adapt(collection, values)])[0]


@router.patch("/{name}/{row_id}")
def update_row(name: str, row_id: int, body: dict[str, Any], owner: Owner) -> dict[str, Any]:
    collection = find(name)
    table = sql.Identifier(collection.table)
    found = run(sql.SQL("SELECT * FROM {} WHERE id = %s AND owner_id = %s").format(table), [row_id, owner])
    if not found:
        raise HTTPException(status_code=404, detail="Not found")
    current = {key: value for key, value in found[0].items() if key in collection.model.model_fields}
    merged = validate(collection, {**current, **body})
    changed = {key: merged[key] for key in body}
    if not changed:
        return found[0]
    updates = [sql.SQL("{} = %s").format(sql.Identifier(column)) for column in changed]
    query = sql.SQL("UPDATE {} SET {}, updated_at = now() WHERE id = %s AND owner_id = %s RETURNING *").format(
        table, sql.SQL(", ").join(updates))
    return run(query, [*adapt(collection, changed), row_id, owner])[0]


@router.delete("/{name}/{row_id}")
def delete_row(name: str, row_id: int, owner: Owner) -> dict[str, int]:
    query = sql.SQL("DELETE FROM {} WHERE id = %s AND owner_id = %s RETURNING id").format(
        sql.Identifier(find(name).table))
    return {"deleted": len(run(query, [row_id, owner]))}


@router.delete("/{name}")
def clear_rows(name: str, owner: Owner) -> dict[str, int]:
    query = sql.SQL("DELETE FROM {} WHERE owner_id = %s RETURNING id").format(
        sql.Identifier(find(name).table))
    return {"deleted": len(run(query, [owner]))}
