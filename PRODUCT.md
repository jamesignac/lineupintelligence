# LineupIntelligence

<!-- impeccable:product-schema 1 -->

## Platform
web

## Stack
User requested React, FastAPI, nba_api and pbpstats. Free immediate database: SQLite by default; optional PostgreSQL/Supabase through DATABASE_URL.

## Product Purpose
Understand observed NBA lineup performance. Select two to five teammates, investigate ratings and shooting, browse all observed units, open player profiles and compare units.

## Capabilities and Constraints
NBA only for this release. All four README tools, seasons, teams, 2–5 player subunits, period and metric filters, percentiles, shot charts, player cards and side-by-side comparisons. Daily update job. No paid feed or account required for local use. Never invent observed data or treat unavailable combinations as predictions.

## Users
NBA analysis workflow from the supplied examples. Specific professional or consumer audience remains open; the implementation assumes frequent desktop exploration and supports mobile.

## Evidence on Hand
README requirements, docs/data-research.md, Databallr and Hoopology references. No proprietary metrics, tracking data or supplied branding assets.

## Product Principles
Always show sample size and data freshness. Compare equivalent cohorts. Make filters reproducible through URLs. Surface ingestion failures and coverage honestly.
