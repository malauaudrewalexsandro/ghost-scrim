# Ghost Scrim

A pre-match scouting tool for VALORANT coaches, built for Category 1 of the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026. It turns past professional matches into answers a coach can act on: where an opponent sets up utility, what their early signals lead to, and which of your own habits are easy to read.

## Menus

| Menu | What it answers |
| --- | --- |
| Utility Map | Where players stand when they cast, by round time. Opens on placed utility (trapwires, alarm bots, walls, traps). |
| Tells | Which early attack signals a team shows, and which site usually follows. |
| Self-Scout | Which habits of *your* team opponents can read, and how to vary them. Pick any team in the data as yours. |
| Operator & Economy | Who holds the Operator, where, and in which buy rounds. |
| Player Tendency | One player's abilities, Operator use and trade kills. |
| Round Lab | Place your five players and see where defender utility was cast nearby. |
| Guess the Enemy | A quiz: guess the plant site from the abilities shown. |
| Game Plan | Collect saved findings, edit them and print them for the team. |

Every count is shown as "x of y rounds", so a small sample is visible as such.

## Run it

You need Docker Desktop with Docker Compose v2 and an internet connection (for map and agent art).

```powershell
git clone https://github.com/malauaudrewalexsandro/ghost-scrim.git
cd ghost-scrim
Copy-Item .env.example .env
docker compose up -d --build
```

Open <http://localhost:3000>. No API key is needed. Match data is not in this repository, so the menus stay empty until you [build the data file](#use-the-full-match-data).

The values in `.env.example` are for local development only.

## Saved data

PostgreSQL stores what the coach saves: Game Plan points, Round Lab setups, quiz answers, AI coach chat and settings. Match data stays in the JSON files. Each browser only sees its own rows (an anonymous cookie, not a login).

The backend creates and updates the tables when it starts, from the files in `backend/app/migrations`. See [CONTRIBUTING.md](CONTRIBUTING.md#change-the-database) to change them.

## Use the full match data

The data comes from the [GRID starter repository](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter). Read its `LICENSE.md` first. Clone it next to this project, then build the local data file (needs Python 3.12 or newer):

```powershell
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
git -C ../stl-hackathon-2026-grid-starter sparse-checkout set val val-ability-supplements meta
cd backend
pip install -r requirements.txt
python -m app.grid_etl --data ../../stl-hackathon-2026-grid-starter --team Cloud9 --team "Cloud9 GC"
cd ..
docker compose restart backend
```

Repeat `--team "Name"` for every team you want to scout or use as your own. Only series involving a listed team are imported.

The result is `backend/data/grid.json`. Git ignores it; do not commit or share it. To cut a small demo excerpt from it, run `python -m app.demo_data` in `backend`. The app uses the excerpt when `grid.json` is missing, and Git ignores it too.

## AI coach (optional)

Coach Ghost floats on every menu. Its menu guides are fixed text. **Analyze**, **Advice**, **What if** and free chat send a request to [OpenRouter](https://openrouter.ai).

1. Create `.env.openrouter` in the project root (ignored by Git) with `OPENROUTER_API_KEY=your_key`. `OPENROUTER_MODEL=` is optional.
2. Run `docker compose up -d backend`.

Without the file the app works and only the AI answers are off.

Only the backend reads the key. The model receives a summary of counts and the text on screen, never the raw data file, and only zero-data-retention providers are allowed. The coach endpoint has no login or rate limit, so set a credit limit on the key before exposing the app.

## How it works

1. `backend/app/grid_etl.py` reads the GRID event files and ability supplements, converts game coordinates to minimap coordinates and writes one record per round, position and cast.
2. A FastAPI backend filters and counts those records. The browser reaches it through Next.js routes.
3. The AI coach explains counts computed by our code; it is told not to invent numbers.

Judgement calls made by this app, not provided by GRID:

- Buy type by average loadout: Eco below 2000, Full from 3900, otherwise Force. Rounds 1 and 13 are Pistol.
- A trade is a kill on the killer within 5 seconds.
- Operator positions are recorded from 10 seconds into the round.
- Tells use abilities cast in the first 35 seconds, need at least 3 rounds, and are marked as low sample below 10.

## Limitations

- The data is historical, not live. The page header shows the date range.
- Markers show where a player stood when casting, not where the ability landed.
- Round Lab is an estimate based on distance to past casts.
- The "AI" in Guess the Enemy is a simple vote over other rounds, not a language model.
- Saved data belongs to one browser; there are no accounts.

## JetBrains tools

- **IntelliJ IDEA**: the IDE the project is developed in.
- **JetBrains Air** and **Junie**: AI-assisted implementation of the data pipeline, menus, AI coach and tests.

## Tests

```powershell
cd backend
pip install -r requirements.txt pytest
python -m pytest
cd ../frontend
npm install
npm run test:utility-map
npm run test:react-konva
```

## Data and legal

- The GRID data is proprietary, is not covered by this project's license and is not included in this repository.
- Never commit API keys, environment files or the full data.
- Map and agent art come from [valorant-api.com](https://valorant-api.com), a community API.
- Ghost Scrim isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## License

The source code is available under the MIT License; see [LICENSE](LICENSE). The license does not cover third-party data or artwork.
