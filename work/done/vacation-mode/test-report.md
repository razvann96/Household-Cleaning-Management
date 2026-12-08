---
task: vacation-mode
artifact: test-report
round: 1
tested_commit: b90ecf8
verdict: pass            # pass | fail
---

# Test report: vacation-mode, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13.1 (Temurin), Windows 11 Pro 10.0.26300; Firestore and Auth emulators (firebase-tools from `api/` devDependencies, project `demo-household-cleaning`, in memory, no import/export), seeded with `src/seed/cli.js`; API run with `src/server.js` and the emulator variables, no `api/.env`

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build (web built; chunk-size warning only), test command: API 179 passed, 0 failed, 0 skipped; web 241 passed, 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`me.test.js`: "stores an away period with another field, and away: null alone removes it") | pass |
| T2 | yes (`me.test.js`: "rejects an invalid away period with 400 and changes nothing; the limits pass") | pass |
| T3 | yes (`plan.test.js`: "gives an away caller an empty plan…") | pass |
| T4 | yes (`plan.test.js`: "shares an away member's due chore on an away day, and not the day after") | pass |
| T5 | yes (`plan.test.js`: "spreads the chores missed while away over k days…") | pass |
| T6 | yes (`plan.test.js`: "keeps a chore due before the period, and an old period changes nothing") | pass |
| T7 | yes (`plan-away-api.test.js`: "reads the away period by each household's local day") | pass |
| T8 | yes (`plan-away-api.test.js`: "gives the caller the due chores of a member away today, skipping missing profiles") | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E9 | pass |
| R2 | T2, E4, E5, E6 | pass |
| R3 | T7 (one stored period, two households in different zones) | pass |
| R4 | T3, T7, E2, E10 | pass |
| R5 | T4, T8, E3, E8 | pass |
| R6 | T5, E7 | pass |
| R7 | T6, E7 | pass |
| R8 | T6 (a period ended 10 days ago cannot be set through the API: R2 rejects it, so only time reaches this state) | pass |

## Exploratory checks

Today 2026-12-08 (Europe/Bucharest and UTC), seeded `demo-apartment` (3 members) and `demo-studio` (1 member).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `PATCH /api/me` as `demo-apartment-1` `{ away: { from: today, to: today+2 }, digestTime: "08:15" }`, then `GET /api/me` | 200; both stored and returned | 200; `away` and `digestTime` in PATCH and GET | pass |
| E2 | `GET .../demo-apartment/plan/today` as the away member | 200, `chores: []`, `later: []`, `away`, budget numbers | `{ day, budget: 30, used: 0, left: 30, chores: [], later: [], away }` | pass |
| E3 | same plan as `demo-apartment-2` | the 4 due chores assigned to member 1 added; no `away` key | 9 → 13 chores, all 4 present, no `away` | pass |
| E4 | `PATCH` `away` = `to` < `from`, 91 days, ended (`to` = today−2), `from` 366 ahead, extra key, `2026-02-30`, `2026-1-5`, numbers, a string, an array, `from` only, `{}` | 400 `fields.away` each; profile unchanged | 400 `fields.away` for all 12; GET identical before and after | pass |
| E5 | `PATCH` a 90-day period; `to` = yesterday (UTC); `from` 365 days ahead (UTC) | 200 each | 200, 200, 200 | pass |
| E6 | `PATCH { timeBudget: null }`; `PATCH {}`; `PATCH /api/me` and `GET .../plan/today` without a token | 400 `fields.timeBudget`; 400 `fields.body` naming `away`; 401, 401 | as expected | pass |
| E7 | period ended yesterday (`2026-12-05`–`2026-12-07`, k = 3); member 1's plan | 2 missed chores (due 12-05, 12-07): the first enters on to+1 (today), the second on to+2; the rest unchanged | only `bathroom--bathroom-disinfect-toilet` (due 12-07) held back; 7 of 8 baseline chores, nothing extra; no `away` key | pass |
| E8 | member 2's plan while member 1's period has ended | same as before any period | identical chore IDs | pass |
| E9 | `PATCH { away: null }`; GET; member 1's plan | 200; no `away`, `digestTime` kept; plan equals the baseline | as expected; plan deep-equal to the baseline | pass |
| E10 | `demo-studio-1` (only member) away today, then cleared | empty plan with `away`; plan back to the baseline after clearing | as expected | pass |

The emulators ran in memory; the API and emulators were stopped afterwards, so the temporary data is gone.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
