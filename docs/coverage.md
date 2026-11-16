# NBA data coverage

Updated November 15, 2026 after the five-season backfill and possession/rebound rebuild. The default range is five completed seasons plus the current season. Counts cover completed regular-season and playoff games in the source inventory.

| Season | Type | Published | Expected | Located shots |
| --- | --- | ---: | ---: | ---: |
| 2021-22 | Regular Season | 1,227 | 1,230 | 216,197 / 216,197 |
| 2021-22 | Playoffs | 87 | 87 | 14,572 / 14,572 |
| 2022-23 | Regular Season | 1,229 | 1,230 | 217,018 / 217,018 |
| 2022-23 | Playoffs | 84 | 84 | 14,651 / 14,651 |
| 2023-24 | Regular Season | 1,227 | 1,230 | 218,146 / 218,146 |
| 2023-24 | Playoffs | 82 | 82 | 13,840 / 13,840 |
| 2024-25 | Regular Season | 1,228 | 1,230 | 219,185 / 219,185 |
| 2024-25 | Playoffs | 84 | 84 | 14,377 / 14,377 |
| 2025-26 | Regular Season | 1,227 | 1,230 | 218,651 / 218,651 |
| 2025-26 | Playoffs | 85 | 85 | 14,473 / 14,473 |
| 2026-27 | Regular Season | 191 | 196 | 33,646 / 33,646 |
| 2026-27 | Playoffs | 0 | 0 | 0 / 0 |

**6,751 validated games and 1,194,756 located shots. 17 games remain held out.** All five completed playoff runs are present. The current season has no completed playoff games yet.

## 2021-22 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022100124 | Player minute mismatch for 0022100124 player 203925: 2004.20 vs 1703.92 seconds |
| 0022100728 | Clock mismatch for 0022100728: 2889.0 vs 2880 |
| 0022100880 | 'LiveFoul' object has no attribute 'get_team_starting_with_ball' |

## 2022-23 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022200225 | Shot-count mismatch for 0022200225 CHA |

## 2023-24 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022300155 | Shot-count mismatch for 0022300155 OKC |
| 0022301104 | Game 0022301104 is not final |
| 0022301129 | Clock mismatch for 0022301129: 2883.0 vs 2880 |

## 2024-25 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022400024 | Shot-count mismatch for 0022400024 DAL |
| 0022400061 | Invalid on-court unit in 0022400061, period 4 |

## 2025-26 Regular Season held-out games

| Game ID | Latest recorded reason |
| --- | --- |
| 0022500093 | Player minute mismatch for 0022500093 player 201142: 2208.20 vs 1688.20 seconds |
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

The importer validates scores, field-goal attempts, total game time, individual player minutes and opponent possession counts. Period starters can be recovered from authoritative NBA range boxscores, adjusted by recorded pre-period substitutions and accepted only if reconciliation succeeds. Raw source feeds and snapshot provenance remain archived.

Parsing stops at the final basketball period-end event. Administrative game-end records and postgame milestone memos cannot add possessions. DRB% is reconstructed from real defensive rebounds and opponent offensive rebounds, including qualifying team rebounds. Pace uses mean offensive/defensive possession volume per 48 shared minutes.

The final database audit found no older derived-fact versions, no mismatched game possession totals and no unit records missing the new rebound counters. The chart defaults to individual attempts, reports the number visible, and offers a full-court view for long-range attempts. Density remains an explicit alternative. Daily history refresh retries corrected source data.
