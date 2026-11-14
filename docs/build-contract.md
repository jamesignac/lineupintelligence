# NBA application implementation contract

This supersedes the React/Next.js and NBA/WNBA proposal in tasks/plan.md. User authorized the full build on November 13, 2026. Actual stack: React/Vite/TypeScript, FastAPI, SQLAlchemy, SQLite immediately, optional PostgreSQL/Supabase, nba_api, pbpstats. Preserve previous research as background.

Deliver slices: (1) database and analytical tests, (2) ingestion and actual NBA sample, (3) FastAPI queries, (4) all four responsive React tools, (5) daily scheduler, run scripts, browser verification and docs. No publication is requested; run from the local repository. Native FastAPI cannot be deployed as a Sites Cloudflare Worker; use the local workflow.

Definitions: observed player subsets, not hypothetical predictions. Metrics sum raw counters first. Percentiles use same season, type, period and unit size with a visible minimum-possession threshold. Shots join event-time lineups. Possession denominators use possession-end lineups and this convention is disclosed. Offense/defense clocks and periods are explicit. Preserve failed-game diagnostics and prior valid records.
