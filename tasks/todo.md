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
- [x] NBA headshots, six default factor groups, DRB% and pace with possession volume.
- [x] Five completed seasons plus current season backfilled and included in daily refresh.
- [x] Administrative postgame possession correction and full database counter audit.
- [x] Season/team-specific archived photos, originating-team profile context and honest missing-archive fallback.

Operational follow-up:

- [ ] Resolve held-out source games in docs/coverage.md when reliable corrections become available.
- [x] Verify Windows task registration and recorded execution; partial feed imports report exit code 1.
- [ ] Test a live Supabase connection if a project is provided; SQLite is operational now.
- [ ] Verify publication/storage permissions before public launch.
