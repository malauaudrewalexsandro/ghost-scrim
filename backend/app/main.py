import os
from contextlib import asynccontextmanager
from typing import Annotated, Literal

import psycopg
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field

from app import coach, db, store
from app.scouting import get_scouting
from app.tells import get_tells
from app.utility_map import get_utility_map, get_utility_map_filters


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Without a database (running the API by hand) the match data menus still work.
    if os.environ.get("DATABASE_HOST"):
        db.migrate()
    yield


app = FastAPI(title="Ghost Scrim API", lifespan=lifespan)
app.include_router(store.router)


@app.get("/health")
def health() -> dict[str, str]:
    try:
        with db.connect() as connection:
            connection.execute("SELECT 1")
    except (KeyError, psycopg.Error) as error:
        raise HTTPException(status_code=503, detail="Database unavailable") from error

    return {"status": "ok", "database": "ok"}


@app.get("/utility-map/filters")
def utility_map_filters() -> dict[str, object]:
    return get_utility_map_filters()


@app.get("/utility-map")
def utility_map(
    team: str = Query(..., min_length=1),
    map_name: str = Query(..., alias="map", min_length=1),
    side: str | None = None,
    agent: str | None = None,
    player: str | None = None,
    skill: str | None = None,
    patch: str | None = None,
    second: int = Query(120, ge=0, le=120),
) -> dict[str, object]:
    return get_utility_map(
        team=team,
        map_name=map_name,
        side=side,
        agent=agent,
        player=player,
        skill=skill,
        patch=patch,
        second=second,
    )


@app.get("/tells")
def tells(
    team: str = Query(..., min_length=1),
    map_name: str = Query(..., alias="map", min_length=1),
    patch: str | None = None,
) -> dict[str, object]:
    return get_tells(team=team, map_name=map_name, patch=patch)


@app.get("/scouting")
def scouting(team: str, map_name: str = Query(..., alias="map")) -> dict[str, object]:
    return get_scouting(team=team, map_name=map_name)


class CoachMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class CoachRequest(BaseModel):
    menu: str = Field(..., max_length=40)
    messages: list[CoachMessage] = Field(..., min_length=1, max_length=20)
    team: str | None = Field(None, max_length=60)
    map: str | None = Field(None, max_length=60)
    patch: str | None = Field(None, max_length=20)
    screen: list[Annotated[str, Field(max_length=300)]] = Field(default_factory=list, max_length=20)
    lang: Literal["id", "en"] = "id"


@app.post("/coach")
def ask_coach(request: CoachRequest) -> dict[str, str]:
    try:
        return coach.ask(
            menu=request.menu,
            messages=[message.model_dump() for message in request.messages],
            team=request.team,
            map_name=request.map,
            patch=request.patch,
            screen=request.screen,
            lang=request.lang,
        )
    except coach.CoachError as error:
        raise HTTPException(status_code=error.status, detail=error.detail) from error
