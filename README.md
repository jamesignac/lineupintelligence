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

- **Experimenter:** select a season, season type, team and 1–5 players. The default factors are net rating, eFG%, TOV%, rebounding (ORB% and DRB%), free throw rate, and pace with possession volume. Offensive/defensive ratings remain available in the expandable section. Explore percentiles, shooting splits and lineup shots; filter by quarter, overtime and dates.
- **Lineup viewer:** browse observed 1–5-player units across the NBA. Search players; filter teams, minutes, possessions and metric values; sort, paginate, export the current page as CSV and open a unit in the experimenter.
- **Player photos and cards:** High-resolution 1040×760 NBA headshots use the selected season and team across rosters, selections, tables, comparisons and profiles. Profile photos use a larger frame and open the original image when clicked. Open a player for averages and an individual shot chart. Archive images are cached separately by resolution, season and team. Missing archives show initials, with no current-team photo substituted into a historical view.
- **Comparer** lets you set up 1–5 players independently on each side. You can compare two different WOWY settings for the same team and players. Shared links preserve the switches on both sides.
- **Shareable URLs:** scope, analysis/comparison selections and viewer filters survive a reload. Mobile includes a collapsible roster and horizontally scrollable tables.

**WOWY** uses actual NBA five-player lineups. Each selected card starts on **WITH**. The team must have every WITH player on the court and every **WITHOUT** player off it. For example, set Brunson to WITH and Towns to WITHOUT to see every minute Brunson played without Towns, including games Towns missed. Five WITH cards match an exact lineup. Unplayed combinations show no result.

Percentiles use the same on-court peer group across switches, based on the number of selected cards.

## Data available locally

Local snapshot on December 16, 2026, with regular-season results through December 15.

| Season | Type | Validated | Discovered |
| --- | --- | ---: | ---: |
| 2021-22 | Regular Season | 1,227 | 1,230 |
| 2021-22 | Playoffs | 87 | 87 |
| 2022-23 | Regular Season | 1,229 | 1,230 |
| 2022-23 | Playoffs | 84 | 84 |
| 2023-24 | Regular Season | 1,227 | 1,230 |
| 2023-24 | Playoffs | 82 | 82 |
| 2024-25 | Regular Season | 1,228 | 1,230 |
| 2024-25 | Playoffs | 84 | 84 |
| 2025-26 | Regular Season | 1,227 | 1,230 |
| 2025-26 | Playoffs | 85 | 85 |
| 2026-27 | Regular Season | 373 | 382 |

**6,933 games and 1,226,404 shots are available.** All retained shots have locations. Twenty-one games remain held out because their feeds do not pass validation. All five completed playoff runs are present. See Data & methodology for live coverage and [the earlier coverage review](docs/coverage.md) for examples.

Season archives, SQLite, build output and dependencies are ignored by Git and present locally. A fresh checkout starts with the current season on first launch. Use `--history` to populate earlier seasons. Only a small compressed real-game regression fixture is tracked.

## Startup updates

Each API launch checks the NBA's completed regular-season and playoff games for the current season. Opening the web app also requests a check on a running server. Tabs share one background job and reuse its result for five minutes. If discovery fails, a new launch can retry after 30 seconds.

The importer fills gaps, rebuilds outdated derived stats and checks the trailing seven days for corrections. Published games and validation failures already checked since the last configured refresh hour are skipped until the next window. Failed downloads can retry on the next check. New finals are eligible immediately on discovery.

The loading screen shows progress for each season type. **Open saved data** lets you keep working during a refresh. Open views reload their data when the job finishes. If the NBA is unavailable, the app keeps the last validated games and displays a warning. Set `STARTUP_REFRESH=false` in `.env` to disable launch checks independently of the daily scheduler.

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

`--history` fills five completed seasons plus the current season by default (2021-22 through 2026-27 in November 2026). The default start advances each October; `HISTORY_START_SEASON` or `--history-start 2021-22` pins an explicit start. Both regular season and playoffs are included. Existing games with older derived facts are rebuilt from archived events to add DRB% counters and correct administrative end-game possession attribution, without downloading those old feeds again.

`--repair-locations` restores missing stored coordinates from cached league fields. Rejected cached games are re-fetched on `--recent` refreshes. Flags include `--limit N`, `--workers 1` through `4`, and `--force` to re-fetch/rebuild selected games. Imports are resumable and transactional per game; a failed revision preserves the last valid records. `import_runs` records diagnostics and `inventory` records expected games. `data/pbpstats/` holds raw JSON, checksums and fetch timestamps. The compatibility adapter preserves raw files while normalizing omitted system actors and applying the feed's explicit event ordering. Missing legacy shot positions can be converted from the same feed's full-court percentages; the conversion is tested against all 175 located attempts in the real-game fixture. Opening-period snapshots are adjusted by recorded boundary substitutions before publication.

## Daily updates

By default the API checks regular-season and playoff games at **7:00 AM Eastern** while the server is running. This daily job covers the five previous seasons and the current one. Set `HISTORY_START_SEASON` to change the range. A file lock prevents concurrent imports sharing a data directory.

The exact runner was exercised against historical data, including logging and playoff import. Task registration and a recorded execution were checked; the available runner log completed with partial coverage. Partial imports exit with code 1 so source exceptions remain visible to operators.

On Windows, you can run the same history update while the app is closed by registering the optional `LineupIntelligence daily NBA refresh` task.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-daily-task.ps1
```

Then set `SCHEDULER_ENABLED=false` and `REFRESH_MODE=windows-task` in `.env` to avoid running two daily jobs. The task runs `scripts/update.ps1` at 7:00 AM Eastern or after a missed start when Windows and the user session are available.

History refresh logs: `data/daily-history.stdout.log` and `data/daily-history.stderr.log`. Explicit single-season runs also use `daily-regular` and `daily-playoffs` logs. Inspect the task in Task Scheduler. Remove it when unwanted with `Unregister-ScheduledTask -TaskName 'LineupIntelligence daily NBA refresh' -Confirm:$false`.

## SQLite or Supabase

SQLite is operational at `data/lineups.db`, in WAL mode. Use SQLite's backup API, or stop the app/importer before copying the database.

To use an existing Supabase project, copy `.env.example` to `.env` and set its private server-side PostgreSQL connection URL, including TLS:

```dotenv
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/postgres?sslmode=require
```

Use the direct connection or session pooler from Supabase's Connect dialog. Credentials never reach React. Schema creation runs on startup/import. Re-import to populate the new database: this switches databases rather than migrating SQLite automatically. No Supabase project was created or live PostgreSQL connection tested here; verify free-tier capacity before a full historical load.

## Player photo archives

Photo archives use the official NBA path `https://cdn.nba.com/headshots/nba/{team_id}/{season_start_year}/1040x760/{player_id}.png`; for example, [LeBron's 2025-26 Lakers headshot](https://cdn.nba.com/headshots/nba/1610612747/2025/1040x760/2544.png). The app verifies imported membership for the requested player, season and team before fetching a photo. Coverage depends on the NBA archive and can be incomplete for traded or short-term players.

## Metric definitions

- Ratings are points per 100 corresponding offensive/defensive possessions; net is their difference. Counters are summed before rates are calculated.
- `eFG% = 100 * (FGM + 0.5 * 3PM) / FGA`.
- `TOV% = 100 * turnovers / offensive possessions`.
- `ORB% = 100 * offensive rebounds / (offensive rebounds + opponent defensive rebounds)`.
- `DRB% = 100 * defensive rebounds / (defensive rebounds + opponent offensive rebounds)`. Both rebound rates use real rebounds identified by pbpstats, including qualifying team rebounds and excluding dead-ball bookkeeping. A partly rebuilt archive leaves DRB% unavailable until its full sample has the counters.
- `FTA per 100 FGA = 100 * FTA / FGA`.
- `Pace = 48 * (offensive possessions + defensive possessions) / (2 * shared minutes)`, calculated from unrounded shared seconds. Possession volume shows actual offensive and defensive counts. Pace is consistent with the [NBA's per-48-minute definition](https://www.nba.com/stats/help/glossary); pace and volume describe style/sample size and have no favorable percentile.
- Percentiles compare the same season, season type, dates, period and unit size. Both offensive and defensive samples must meet the visible threshold. Ties use midranks; lower defensive/turnover rates rank better. Viewer performance/search filters do not change the reference pool. The viewer defaults to all observed units, including small samples; its default percentile qualification remains 20 possessions.
- Lineup charts show shots by the WITH players during matching minutes. If every card is set to WITHOUT, the chart shows all team shots during those minutes. Player charts show only that player's attempts. The chart defaults to FG% and 3PT FG% with makes and attempts. Use **Area** to combine Paint, Midrange and Threes. Choose **All** to reset the areas. The **Result** filter shows all shots, makes or misses within those areas. Each FG% uses both makes and misses for the selected shooters.
- Paint includes two-pointers inside or on the boundary of the painted lane. Midrange includes other located two-pointers. Threes use the recorded shot value. Attempts without coordinates count toward overall FG% and, for threes, 3PT FG%.
- Made and missed filters change the plotted shots without changing either percentage. Full court reveals long-range shots. Density circles show volume by size and accuracy by color.
- Played seconds and possession counts use deduplicated pbpstats base statistics and its substitution attribution. Event-time shooting and possession allocation are distinct; counts can differ from NBA website conventions.
- Player-card boxscore averages honor season/type/dates; individual shot charts also honor period filters. The card states the difference.

The importer requires valid five-player contexts and reconciles scores, field-goal counts, opponent possession counts and clock totals (2-second game-clock tolerance, 3-second individual-player tolerance for source rounding). Parsing stops at the final basketball `Period End` event, excluding administrative `Game End` records and postgame milestone memos; otherwise the live parser can count an extra defensive possession for both teams. Raw archives remain unchanged. Unresolved games are held out rather than assigning guessed players. Review source publication/storage permissions before a public or commercial launch; open-source client licenses do not grant all data rights.

## Development and checks

```powershell
.\.venv\Scripts\python.exe -m pytest tests -q
npm.cmd run build --prefix frontend
# Built app running on port 8000, with the full five-season backfill:
npm.cmd run test:e2e --prefix frontend
```

For frontend development, run `npm run dev --prefix frontend` alongside FastAPI; Vite proxies `/api` to port 8000. Browser tests use the installed Google Chrome browser. Screenshots go to `artifacts/`.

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
