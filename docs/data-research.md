# LineupIntelligence: data and inspiration research

Research date: November 13, 2026 (America/New_York). User preference: start with free/public sources. This is research and a proposed implementation, not an implemented application.

> Implementation update: the user subsequently chose an NBA-only React/FastAPI app with SQLite by default. See [README](../README.md) for the implemented application; the original research below is retained as background.

## Recommendation

Use a Python ingestion pipeline built around `nba_api`, `pbpstats`, and the league feeds they wrap. Use the hosted PBP Stats API to explore and cross-check results. Evaluate SportsDataverse's WNBA archives as a backfill aid. Store normalized data and publish your own aggregates rather than requesting upstream services on every page load.

Build the web app with Next.js/React/TypeScript and PostgreSQL. Prove the data pipeline on a small NBA and WNBA sample before building the full interface or downloading years of history. The difficult work is reconstructing reliable on-court context and possession attribution, not drawing the table.

Free access is a useful starting point, but does not establish permission for every publication or commercial use. Record source terms, attribution requirements, and storage/display permissions before public launch. An open-source client's license and the underlying sports data rights are separate questions. See the [nba_api license and data-terms explanation](https://github.com/swar/nba_api#license-and-terms-of-use).

## What the inspiration sites use

These observations came from published pages, response headers, HTML, and public JavaScript. They do not reveal complete server architectures. Bundle filenames are deployment-specific observations, not stable integration points.

### Databallr

| Finding | Evidence and confidence |
| --- | --- |
| React frontend | Confirmed: public entry bundle contains the React DOM runtime and `createRoot`. |
| Vite build tooling | Confirmed: entry bundle contains `__vite__mapDeps` and hashed lazy-loaded modules. |
| Netlify web hosting | Confirmed: response `Server: Netlify`, Netlify RUM script, and `X-Nf-Request-Id`. This identifies the web host, not necessarily the data backend. |
| Supabase integration | Confirmed: Supabase JS runtime and Supabase service origins occur in the entry bundle. Exact database ownership and division of responsibilities are not public. |
| Separate API | Confirmed: entry bundle references `https://api.databallr.com` and routes including `/v1/nba/wowy/stats`, `/v1/wnba/wowy/stats`, and `/v1/nba/wowy/stats-range`. |
| Flask backend | Indicated by an explicit “Using secure Flask backend” log in the WOWY service module; server framework was not independently authenticated. |
| Basketball data | Its [privacy policy](https://databallr.com/privacy-policy) says it uses official NBA sources. Public navigation metadata describes WNBA analytics as PBPStats-derived. The [WOWY](https://databallr.com/wowy) module fetches prepared lineup records with player IDs, points, offensive/defensive possessions, minutes, and shooting splits. Its current combo module also presents play-by-play build provenance and invalid-event counts. |
| Additional purchased/model data | Its [ShotQuality methodology](https://databallr.com/shotquality) explicitly credits ShotQuality pre-shot expected values. That enrichment is separate from what is needed for this MVP. |

Technical evidence inspected: `/assets/index-CKhYPXmN.js`, `/assets/wowyService-C8D4s3z6.js`, `/assets/WowyCombos-WDpZAyZs.js`, and `/assets/ShotQuality-CqZpmcvU.js`, served by [databallr.com](https://databallr.com/).

**Takeaway:** a React interface over a separately prepared analytics dataset is the relevant pattern. The evidence does not prove that every NBA WOWY statistic comes from the hosted PBP Stats API, nor expose the complete ingestion process, database schema, or backend hosting.

### Hoopology

| Finding | Evidence and confidence |
| --- | --- |
| Next.js / React App Router | Confirmed: `/_next/static/chunks/`, React runtime, RSC payloads, Next router headers, and Turbopack bundle. |
| Vercel hosting | Confirmed: `Server: Vercel`, `X-Vercel-Cache`, and `X-Vercel-Id`. |
| Supabase integration | Confirmed: browser bundle contains Supabase client/runtime references and a Supabase project origin. This alone does not prove every basketball query uses Supabase. |
| Basketball sources | [On/off page](https://hoopologyviz.com/on-off) credits NBA.com and pbpstats in the search-indexed rendered content. |
| Own query layer | Confirmed: bundles on the linked [lineup page](https://hoopologyviz.com/on-off-2) reference `/api/league-lineups`, `/api/lineup-games`, `/api/lineup-ranks/batch`, `/api/game-lineups`, `/api/team-flow`, and `/api/shot-chart`. These are implementation observations, not APIs offered to third-party developers. |
| Update cadence | Its [support page](https://hoopologyviz.com/support) says updates happen several times daily and finished games usually appear within an hour. |

Technical evidence: HTML/headers of `/on-off-2` and its public chunks, especially `02b5c741164146bd.js`, `b3f3950f6171b7a9.js`, and `f8b5db706a5a2804.js` at the time of inspection. Server-side ingestion language and complete database architecture remain unknown.

**Takeaway:** both inspirations expose their own application data layer. Use them as interaction and architecture references; source our data from providers rather than their private application endpoints.

## Candidate data sources

### Free/public routes

| Source | Useful capabilities | Limits / decision |
| --- | --- | --- |
| [NBA/WNBA feeds through nba_api](https://github.com/swar/nba_api) | Rosters, player profiles, box scores, lineup summaries, play-by-play, shot charts; many endpoints accept league IDs. No API key. | Primary raw-data candidate. Community client for league website APIs, with no contracted availability. Maintainers document throttling and cloud-IP timeouts. Test each league and season. |
| [pbpstats Python package](https://github.com/dblackrun/pbpstats) | Adds on-court lineups to events and parses possessions, start/end context, and shot zones for NBA/WNBA. | Recommended processing foundation. A parser, not an independent licensed feed. Pin versions and validate current-season compatibility. |
| [PBP Stats hosted API](https://api.pbpstats.com/docs) | Prepared lineup totals, WOWY, subunits, possessions, and shot queries. | Best quick research route and comparison source. Verify full retrieval, request policy, and rights before production dependence. No production service commitment verified. |
| [SportsDataverse WNBA archives](https://github.com/sportsdataverse/wehoop-wnba-stats-data) | Downloadable season datasets; [PBP schema](https://github.com/sportsdataverse/wehoop-wnba-stats-data/blob/main/docs/datasets/pbp.md) documents event IDs, period/clock, and legacy shot coordinates. | Useful backfill candidate. Validate missing coordinates, coverage, revision timing, and attribution. A documented file existing for a season is not proof every game/field is complete. |

The [SportsDataverse Python documentation](https://py.sportsdataverse.org/docs/wnba/reference/additional/wnba-stats-api) also documents WNBA live boxscore/PBP access on `cdn.wnba.com`. Keep an adapter for this possibility; parser compatibility and shot joins must be established in the feasibility task.

### Paid alternatives, if free sources become insufficient

| Provider | What is documented | Assessment for this app |
| --- | --- | --- |
| [BALLDONTLIE NBA](https://docs.balldontlie.io/) | GOAT is $39.99/month per league. NBA endpoints include five-player per-game lineup stats, shots and PBP. Lineup stats start in 2018–19, with variable coverage and postgame delay. | Concrete lower-cost NBA alternative. Does not automatically satisfy period-filtered subunits or event-to-lineup shot joins. |
| [BALLDONTLIE WNBA](https://wnba.balldontlie.io/) | Separate league subscription; documents PBP and shot-location aggregates. GOAT $39.99/month; PBP is also listed in ALL-STAR. | WNBA documentation does not establish NBA-equivalent five-player lineup stats or individual shot coordinate coverage. Two GOAT league plans total $79.98/month, but would not prove full MVP coverage. |
| [Sportradar NBA PBP](https://developer.sportradar.com/basketball/reference/nba-play-by-play) and [WNBA PBP](https://developer.sportradar.com/basketball/reference/wnba-play-by-play) | Detailed event feeds with on-court and location fields; WNBA documentation includes a lineup-tracking availability flag. | Strong commercial evaluation candidate. Require sample games, historical coverage, lineup tracking availability, and storage/display rights in the quote. No dollar price verified. |
| [SportsDataIO](https://sportsdata.io/developers) | Commercial Leagues API for deep coverage; free trial is scrambled. Discovery Lab is a separate hobby product. | Secondary commercial candidate. Discovery Lab excludes WNBA; do not assume the inexpensive product provides deep cross-league PBP. Confirm lineup/shot fields with sales. |

Prices are research-time advertised monthly prices, not purchases or contractual quotes. Paid services were assessed from documentation; no accounts, trials, or subscriptions were created.

## Endpoints to evaluate first

### League website data via nba_api

- `LeagueDashLineups`: season/team lineup baseline; [endpoint reference](https://github.com/swar/nba_api/blob/master/docs/nba_api/stats/endpoints/leaguedashlineups.md). Evaluate `GroupQuantity` for subunits, and league/period/date filters rather than assuming equal support everywhere.
- `ShotChartDetail`: shot identity and locations; [endpoint reference](https://github.com/swar/nba_api/blob/master/docs/nba_api/stats/endpoints/shotchartdetail.md). Pair shots with enhanced PBP to obtain full on-court context.
- Play-by-play and boxscores: capture events, substitutions, player minutes, and period starters. Choose the supported feed/parser combination after the sample test, not from an old code example.
- Player/team metadata and season rosters: establish canonical IDs and historical membership.

### PBP Stats API

The [OpenAPI schema](https://api.pbpstats.com/openapi.json) was inspected directly. Useful routes include:

| Route | Purpose |
| --- | --- |
| `/get-teams/{league}` | League team IDs. |
| `/get-team-players-for-season` | Season-specific team player options. |
| `/get-totals/{league}` | Player/team/lineup totals; supports season, season type, team and date parameters. |
| `/get-wowy-stats/{league}` | Team lineup splits; schema includes period, clock, margin and date filters. Verify actual response and inclusion/exclusion semantics before integration. |
| `/get-lineup-subunit-stats/{league}` | Subunit efficiencies; investigate for independent checks. |
| `/get-shots/{league}` | Shots by entity with period/time/shot filters. Validate whether entity selection provides the required lineup scope. |
| `/get-possessions/{league}` | Possession inspection. Documentation warns results are limited to 500 matching possessions; not a bulk-export assumption. |

Do not assume that every endpoint supports every filter: the inspected shot schema, for example, differs from the WOWY schema.

## Requests actually verified

Small unauthenticated requests were made from this development environment:

| Request | Result |
| --- | --- |
| `GET https://api.pbpstats.com/get-teams/nba` | HTTP 200, `teams` array with 30 records. |
| `GET https://api.pbpstats.com/get-teams/wnba` | HTTP 200, `teams` array with 15 records. |
| `GET https://api.pbpstats.com/get-totals/nba?Season=2025-26&SeasonType=Regular%20Season&Type=Lineup` | HTTP 200, 500 lineup rows with player combinations, offensive/defensive possessions and scoring. |
| `GET https://api.pbpstats.com/get-totals/wnba?Season=2025&SeasonType=Regular%20Season&Type=Lineup` | HTTP 200, 500 lineup rows. Fields include canonical player combinations, team IDs, seconds, offensive/defensive possessions, points and shooting splits. |

The 500-row lineup results are a completeness warning, not a verified explanation of the server's limiting logic. They could omit short-minute combinations. Neither they nor the documented possession cap are an adequate basis for league-wide percentiles without a complete retrieval strategy.

Not yet validated: end-to-end raw-game parsing, lineup/shot joins, current-season historical completeness, production-host connectivity, or provider publication rights. Availability tests establish response access, not statistical correctness or permission.

## Product implications

1. **“Experimenter” initially means observed combinations.** Selecting two players means all actual minutes with both on court, regardless of the other three teammates. A five-player selection means that exact unit. Unplayed combinations should say “No observed minutes.” Predicting hypothetical units requires a separate model.
2. **Totals first, rates second.** Add points and offensive/defensive possessions across qualifying records, then calculate ratings. Never average row ratings or percentages without their denominators.
3. **Period filters need granular data.** A season lineup summary cannot recover Q4-only shooting or possession stats. Preserve events, stints and possession context from the beginning.
4. **Percentiles are our calculation.** Define peers by league, season, season type and unit size, with a visible possession threshold. Lower defensive rating should rank as better. Missing data and zero denominators are not zero performance.
5. **Observed ratings are descriptive.** They do not isolate causal player impact or adjust for teammates/opponents. Keep proprietary impact metrics and tracking-based shot quality outside this MVP.

The proposed architecture, definitions, costs, risks, and delivery sequence are in [the build plan](../tasks/plan.md); implementation tasks are in [the checklist](../tasks/todo.md).

## Season and team headshots — verified November 16, 2026

Official NBA archives support `https://cdn.nba.com/headshots/nba/{team_id}/{season_start_year}/1040x760/{player_id}.png`. The [2025 Lakers archive for LeBron James](https://cdn.nba.com/headshots/nba/1610612747/2025/1040x760/2544.png) returns a 1040×760 Lakers portrait, visually checked against the current-team image. The app now requests and caches photos by selected season and team, including the originating team for player cards opened from comparisons or lineup tables. The generic latest-photo route remains available for older API clients; the UI uses the archive route.

An initial check of 100 actual player/season/team combinations across the Lakers, Celtics and Knicks found 92 archived images. Missing archives show initials instead of silently using a different season or team. Availability is source-dependent, particularly for players on short-term contracts or multiple teams in a season.
