# LineupIntelligence

A lightweight NBA lineup workspace built with **React, TypeScript, FastAPI, nba_api and pbpstats**. SQLite works immediately without an account; PostgreSQL/Supabase is optional. All basketball statistics come from imported, validated NBA games.

## Run

This workspace already has dependencies, a production React build and real NBA data installed:

```powershell
.\start.cmd
```

Open **http://127.0.0.1:8000**. FastAPI serves React and `/api` from one process. API documentation is at `/docs`. Stop with Ctrl+C.

For a fresh checkout, install Python 3.11+ and Node.js 22.12+ or 24 LTS:

```powershell
.\setup.cmd -ImportSample
.\start.cmd
```

Setup uses the tested Python lockfile and `npm ci`. The sample import fetches up to 30 actual current-season games. A portable Node runtime in `.tools/`, when present, is supported. The launchers use a process-only PowerShell execution-policy override; they do not change system policy.

On macOS/Linux:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.lock.txt
npm ci --prefix frontend
npm run build --prefix frontend
python -m backend.pipeline --recent --limit 30
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

## Features

- **Experimenter:** select a season, season type, team and 2-5 teammates. Explore shared minutes, possessions, offensive/defensive/net ratings, percentiles, shooting splits and a lineup shot chart. Filter by quarter, overtime and dates.
- **Lineup viewer:** browse observed 2-, 3-, 4- and 5-player units across the NBA. Search players; filter teams, minutes, possessions and metric values; sort, paginate, export the current page as CSV and open a unit in the experimenter.
- **Player cards:** open any roster/selected/table player for a profile, averages and individual shot chart.
- **Comparer:** independently select teams and 2-5 teammates per side; compare performance, sample sizes, percentiles and shots.
- **Shareable URLs:** scope, analysis/comparison selections and viewer filters survive a reload. Mobile includes a collapsible roster and horizontally scrollable tables.

NBA only for this release. Two to four selected players aggregate actual five-player units containing them. Five players match an exact unit. Unplayed combinations have no observed result; this app does not predict hypothetical lineups.

## Data available locally

Snapshot on November 14, 2026, after the data completeness repair:

| Season | Type | Validated | Discovered |
| --- | --- | ---: | ---: |
| 2024-25 | Regular season | 1,227 | 1,230 |
| 2024-25 | Playoffs | 84 | 84 |
| 2025-26 | Regular season | 1,227 | 1,230 |
| 2025-26 | Playoffs | 85 | 85 |
| 2026-27 | Regular season | 177 | 182 |

**2,800 games and 497,629 shots are available. All retained shots have locations. Eleven games remain held out** because their feeds do not pass validation. Coverage notices and per-season game/shot counts are available through Data & methodology. See [held-out games](docs/coverage.md). Counts change after updates.

Season archives, SQLite, build output and dependencies are ignored by Git and present locally. A fresh checkout needs an import. Only a small compressed real-game regression fixture is tracked.

## Import

```powershell
# Resume a regular-season backfill
.\.venv\Scripts\python.exe -m backend.pipeline --season 2024-25

# Playoffs
.\.venv\Scripts\python.exe -m backend.pipeline --season 2024-25 --type Playoffs

# Current season, including corrections from the trailing seven days
.\.venv\Scripts\python.exe -m backend.pipeline --recent

# Specific game, using cached source data when available
.\.venv\Scripts\python.exe -m backend.pipeline --season 2024-25 --games 0022400001
```

`--history` fills every configured season, for example `python -m backend.pipeline --history --history-start 2024-25`. `--repair-locations` restores missing stored coordinates from cached league fields. Rejected cached games are re-fetched on `--recent` refreshes. Flags include `--limit N`, `--workers 1` through `4`, and `--force` to re-fetch/rebuild selected games. Imports are resumable and transactional per game; a failed revision preserves the last valid records. `import_runs` records diagnostics and `inventory` records expected games. `data/pbpstats/` holds raw JSON, checksums and fetch timestamps. The compatibility adapter preserves raw files while normalizing omitted system actors and applying the feed's explicit event ordering. Missing legacy shot positions can be converted from the same feed's full-court percentages; the conversion is tested against all 175 located attempts in the real-game fixture. Opening-period snapshots are adjusted by recorded boundary substitutions before publication.

## Daily updates

**Registered in this workspace:** Windows task `LineupIntelligence daily NBA refresh`, at **7:00 AM Eastern**. It runs `scripts/update.ps1` for every season from `HISTORY_START_SEASON` (default 2024-25) through the current season, including regular season and playoffs, while the app is closed. Windows and the task's user session must be available; a missed start runs when available. The local `.env` disables the duplicate API scheduler and identifies `REFRESH_MODE=windows-task`.

The exact runner was exercised against historical data, including logging and playoff import. The first timed execution has not occurred yet. Partial imports exit with code 1 so source exceptions remain visible to operators.

Register on another Windows installation with:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-daily-task.ps1
```

Then set `SCHEDULER_ENABLED=false` and `REFRESH_MODE=windows-task` in `.env`. Alternatively, the default API scheduler refreshes both types at 07:00 America/New_York **while the single API process runs**. The API scheduler uses the same history range, so an intervening season is not silently skipped. Set `HISTORY_START_SEASON` to change the range after verifying source coverage. Use one scheduling method. A file lock prevents concurrent import processes sharing a data directory.

History refresh logs: `data/daily-history.stdout.log` and `data/daily-history.stderr.log`. Explicit single-season runs also use `daily-regular` and `daily-playoffs` logs. Inspect the task in Task Scheduler. Remove it when unwanted with `Unregister-ScheduledTask -TaskName 'LineupIntelligence daily NBA refresh' -Confirm:$false`.

## SQLite or Supabase

SQLite is operational at `data/lineups.db`, in WAL mode. Use SQLite's backup API, or stop the app/importer before copying the database.

To use an existing Supabase project, copy `.env.example` to `.env` and set its private server-side PostgreSQL connection URL, including TLS:

```dotenv
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/postgres?sslmode=require
```

Use the direct connection or session pooler from Supabase's Connect dialog. Credentials never reach React. Schema creation runs on startup/import. Re-import to populate the new database: this switches databases rather than migrating SQLite automatically. No Supabase project was created or live PostgreSQL connection tested here; verify free-tier capacity before a full historical load.

## Metric definitions

- Ratings are points per 100 corresponding offensive/defensive possessions; net is their difference. Counters are summed before rates are calculated.
- `eFG% = 100 * (FGM + 0.5 * 3PM) / FGA`.
- `TOV% = 100 * turnovers / offensive possessions`.
- `OREB% = 100 * offensive rebounds / (offensive rebounds + opponent defensive rebounds)`, using real rebounds identified by pbpstats.
- `FTA per 100 FGA = 100 * FTA / FGA`.
- Percentiles compare the same season, season type, dates, period and unit size. Both offensive and defensive samples must meet the visible threshold. Ties use midranks; lower defensive/turnover rates rank better. Viewer performance/search filters do not change the reference pool. The viewer defaults to all observed units, including small samples; its default percentile qualification remains 20 possessions.
- Lineup charts include every teammate's field-goal attempt with the selected players on court. Player charts include only that player's attempts. Missing coordinates remain in totals and are disclosed. The default shows individual attempts. The visible-attempt count is explicit; switch to full court to include long-range shots. Density-circle size encodes volume when selected; the color threshold appears in the legend.
- Played seconds and possession counts use deduplicated pbpstats base statistics and its substitution attribution. Event-time shooting and possession allocation are distinct; counts can differ from NBA website conventions.
- Player-card boxscore averages honor season/type/dates; individual shot charts also honor period filters. The card states the difference.

The importer requires valid five-player contexts and reconciles scores, field-goal counts and clock totals (2-second game-clock tolerance, 3-second individual-player tolerance for source rounding). It holds out unresolved games rather than guessing players. Review source publication/storage permissions before a public or commercial launch; open-source client licenses do not grant all data rights.

## Development and checks

```powershell
.\.venv\Scripts\python.exe -m pytest tests -q
npm.cmd run build --prefix frontend
# Built app running on port 8000, with imported 2024-25 data:
npm.cmd run test:e2e --prefix frontend
```

For frontend development, run `npm run dev --prefix frontend` alongside FastAPI; Vite proxies `/api` to port 8000. Browser tests use installed Windows Chrome; adjust `frontend/playwright.config.ts` for other platforms. Screenshots go to `artifacts/`.

Python tests cover metrics, percentiles, API inputs/filtering, historical rosters, empty ranges, real-game reconciliation, compatibility, idempotency and failure-safe imports. Starlette currently emits an upstream deprecation warning for its httpx test transport; tests pass.

An optional Dockerfile builds React and runs one FastAPI process with persistent `/app/data`. Docker was not available for container verification here. Use one worker for the API scheduler, or disable it with external scheduling.

## Structure

- `backend/`: FastAPI, queries, SQLAlchemy models and NBA pipeline.
- `frontend/`: React/Vite interface and browser tests.
- `scripts/`: Windows setup, run and scheduled-update scripts.
- `tests/`: Python tests and compressed real-game fixture.
- `data/`: ignored local database and source archives.

[Design system](DESIGN.md) · [Original research](docs/data-research.md) · [Implementation record](tasks/plan.md)

Inspiration: [Databallr WOWY](https://databallr.com/wowy/?team=NYK&from=2027&to=2027&players=1628973) and [Hoopology lineups](https://hoopologyviz.com/on-off-2).
