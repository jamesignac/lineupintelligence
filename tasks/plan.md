# NBA application implementation record

## November 15 additions

User request: player photos, six default factor groups, and five past seasons.

- Use NBA player-ID headshots with initials on image failure in roster, selections, tables, comparisons and profile cards.
- Default to net rating, eFG%, TOV%, rebounding (ORB% and DRB%), free throw rate, and pace with possession volume. Keep offensive/defensive ratings available. Pace uses the mean offensive/defensive possession count per 48 shared minutes; volume and pace are descriptive, without favorable percentiles.
- Default history spans five completed seasons plus the current season (2021-22 through 2026-27 today), advances at season rollover, and supports an explicit start override.
- Rebuild stored games from cached events to add defensive rebound counters; publish only after existing validation. Backfill both regular season and playoffs. Verify formulas, APIs, browser layout, image failure, and coverage.
- Real-data audit found the live parser counted the administrative `Game End` action (possession=0) as a defensive possession for both teams. The adapter now omits that administrative action, allowing the actual final `Period End` to close the possession. Opponent offensive/defensive counters must match before publication. The real-game fixture verifies this correction.
- Delivered and verified: 6,751 validated games across 2021-22 through 2026-27, 1,194,756 located shots, all five completed playoff runs, and 17 held-out source/parser exceptions. Every published game has the updated derived facts; the database audit found no unbalanced game possessions or missing rebound counters. Verification: 42 Python tests, production build, nine Chrome flows including every completed season, desktop/mobile inspection, and a detected photo-validation mutation. NBA photos are cached locally because direct browser access to the NBA CDN failed in this environment.
- Follow-up: upgraded NBA photos to 1040×760 in a separate resolution cache, with versioned browser URLs. Replaced all 186 previously cached photos and verified each PNG's dimensions. The updated Austin Reaves endpoint returns 200 with a 1040×760 image; 42 Python tests, three targeted Chrome flows and the production build pass.
- November 16 photo-display follow-up: the live port-8000 backend served Austin Reaves's photo successfully, while the user's capture showed the previous initials-only frontend. Verified the exact Lakers/profile view in fresh Chrome on the live server. Added no-store policies for app HTML and unavailable-photo responses, advanced the browser image version, and verified a fresh app URL serves the new build without interrupting the user's server. The header policies apply on the next normal backend restart. Verification: 43 Python tests, production build and three browser flows on port 8000, including the reported Austin Reaves profile.
- Profile-detail follow-up: retained the verified 1040×760 source images, enlarged profile photos to 208×152 (156×114 on mobile), and added a keyboard-accessible link that opens the original image. Profile images load eagerly; roster thumbnails remain lazy. Verified full-size image dimensions in a new browser tab, responsive dialog layout, fallback initials and comparison flow. Production build and four targeted Chrome flows pass.
- Season-accurate photo follow-up: verified the official team/year archive and visually confirmed LeBron's 2025-26 Lakers portrait. Every UI photo now includes selected season and originating team; profile cards preserve that context from roster, table and comparison clicks. Added a validated archive-photo endpoint and separate season/team caches. Missing archives use initials, never a generic latest image. Warmed 100 relevant combinations (92 available); confirmed the archived 1040×760 response matches the NBA source. Verification: 46 Python tests, 11 browser flows, final targeted checks for right-side comparison context and season changes after image failure, production build, and a regression mutation detecting current-photo substitution. The running local API needs its normal restart to load the added archive route.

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

See README.md and docs/coverage.md for data availability and unresolved source games. NBA-only scope is intentional; hypothetical predictions, WNBA and tracking/proprietary metrics are outside this release. Supabase connectivity and Docker packaging are supplied but were not live-tested. Windows task registration and a recorded runner execution were verified; partial source coverage reports exit code 1. Source publication rights need review before public launch.

Detailed operating commands and metric definitions are in README.md. Screenshots are under ignored artifacts/.

## Data completeness repair ? November 14, 2026

Filled the missing 2025-26 season and playoffs; recovered authoritative period starters with boundary-substitution handling; added per-player minute reconciliation and known-bad publication quarantine; recovered all missing stored shot coordinates from alternate source fields. The viewer now includes all observed units by default, with percentile qualification kept separate. Charts show individual attempts, visible-location counts and an explicit full-court option. Daily refresh covers every configured season instead of only the current season. See docs/coverage.md for the remaining eleven excluded games. Verification: 31 Python tests and six browser flows.
