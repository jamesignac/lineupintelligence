# NBA data coverage

Updated November 14, 2026 after the completeness repair. Counts are observed source inventory, not a claim of all NBA history.

| Season | Type | Published | Expected | Located shots |
| --- | --- | ---: | ---: | ---: |
| 2024-25 | Playoffs | 84 | 84 | 14,377 / 14,377 |
| 2024-25 | Regular Season | 1227 | 1230 | 218,981 / 218,981 |
| 2025-26 | Playoffs | 85 | 85 | 14,473 / 14,473 |
| 2025-26 | Regular Season | 1227 | 1230 | 218,651 / 218,651 |
| 2026-27 | Regular Season | 177 | 182 | 31,147 / 31,147 |

## 2024-25 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022400024 | Shot-count mismatch for 0022400024 DAL |
| 0022400061 | Invalid on-court unit in 0022400061, period 4 |
| 0022400771 | Invalid on-court unit in 0022400771, period 5 |

## 2025-26 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022500093 | Player minute mismatch: player 201142 has 2208.20 reconstructed vs 1688.20 boxscore seconds, persists after source re-fetch |
| 0022500132 | Shot-count mismatch for 0022500132 SAC |
| 0022500338 | Shot-count mismatch for 0022500338 BOS |

## 2026-27 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022600009 | Clock mismatch for 0022600009: 2775.0 vs 2880 |
| 0022600102 | type object 'Rebound' has no attribute 'EventOrderError' |
| 0022600142 | Invalid on-court unit in 0022600142, period 3 |
| 0022600186 | No opening snapshot identified five active players per team before substitutions |
| 0022600218 | type object 'Rebound' has no attribute 'EventOrderError' |

The importer validates scores, field-goal attempts, total game time and individual player minutes. Period starters can be recovered from authoritative NBA range boxscores, adjusted by recorded pre-period substitutions and accepted only if reconciliation succeeds. Raw source feeds and snapshot provenance remain archived.

All 497,629 retained shots currently have locations. The chart defaults to individual attempts, reports the number visible, and offers a full-court view for long-range attempts. Density remains an explicit alternative.

The current season has no completed playoff games yet. Eleven discovered games remain held out; nightly history refresh retries corrected source data. Player time reconciliation currently reports no differences above the three-second rounding tolerance in published games.
