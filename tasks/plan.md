# NBA application implementation record

Updated November 14, 2026. The user's React/FastAPI, NBA-only build request supersedes the earlier Next.js / NBA-and-WNBA proposal. Original research is retained in docs/data-research.md.

## Architecture

React/Vite/TypeScript builds into frontend/dist. FastAPI serves the build and a read-only API. SQLAlchemy uses SQLite locally and optional PostgreSQL/Supabase via DATABASE_URL. nba_api discovers games; public NBA live feeds supply raw data; pbpstats parses possessions and lineups. Validation precedes transactional per-game replacement.

## Delivered slices

1. Analytical tests: weighted rates, nulls, observed subsets, percentile direction and ties.
2. Database/pipeline: source manifests, canonical IDs, period/unit facts, event-time shots, boxscores, coverage, diagnostics, correction-safe reruns and cross-process locking.
3. API: metadata, teams, historical rosters, player profiles, lineup analysis and viewer filters/sorting/pagination.
4. React: all four README tools, shared URLs, CSV export, keyboard controls, player dialog, responsive tables/courts and collapsed mobile roster.
5. Daily updates: regular/playoff refreshes and a correction window; registered Windows task at 07:00 Eastern, with an alternate in-process scheduler.
6. Verification: real backfills and fixture tests, production React build, desktop/mobile Chrome flows, final visual review with four findings resolved.

## Operational limits

See README.md and docs/coverage.md for data availability and unresolved source games. NBA-only scope is intentional; hypothetical predictions, WNBA and tracking/proprietary metrics are outside this release. Supabase connectivity and Docker packaging are supplied but were not live-tested. The Windows runner was exercised; its first timed execution remains pending. Source publication rights need review before public launch.

Detailed operating commands and metric definitions are in README.md. Screenshots are under ignored artifacts/.

## Data completeness repair ? November 14, 2026

Filled the missing 2025-26 season and playoffs; recovered authoritative period starters with boundary-substitution handling; added per-player minute reconciliation and known-bad publication quarantine; recovered all missing stored shot coordinates from alternate source fields. The viewer now includes all observed units by default, with percentile qualification kept separate. Charts show individual attempts, visible-location counts and an explicit full-court option. Daily refresh covers every configured season instead of only the current season. See docs/coverage.md for the remaining eleven excluded games. Verification: 31 Python tests and six browser flows.
