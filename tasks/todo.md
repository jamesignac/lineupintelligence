# NBA app delivery checklist

The user's NBA-only React/FastAPI request supersedes the previous research checklist.

- [x] Analytical tests for observed 2-5 player units and percentile semantics.
- [x] Immediate SQLite database and optional PostgreSQL/Supabase configuration.
- [x] Resumable nba_api/pbpstats ingestion, raw archives and manifests.
- [x] Score, shot-count, clock and five-player-context validation.
- [x] Regression-tested adapters for omitted system actors and authoritative event ordering.
- [x] Historical/current NBA backfills with visible coverage disclosures.
- [x] FastAPI routes and React UI for all four README tools.
- [x] Quarter/date/metric filters, samples, percentiles, shot charts and shared URLs.
- [x] Responsive design and all four visual-review corrections.
- [x] Windows daily task registered; exact runner exercised with regular season and playoffs.
- [x] Setup/start scripts, dependency lockfiles, optional container and operating docs.
- [x] Python, production build and desktop/mobile browser verification.

Operational follow-up:

- [ ] Resolve held-out source games in docs/coverage.md when reliable corrections become available.
- [ ] Observe the first timed 07:00 Eastern Windows refresh; registration and runner were tested.
- [ ] Test a live Supabase connection if a project is provided; SQLite is operational now.
- [ ] Verify publication/storage permissions before public launch.
