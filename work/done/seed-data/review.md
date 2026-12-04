---
task: seed-data
artifact: review
round: 1
plan_version: 2
reviewed_commit: b541c80    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: seed-data, round 1

## Reviewed

- `git diff main...b541c80`: 16 files outside `work/`, +718 / -4 lines (409 production lines in 10 files: over the ~300 budget, accepted by the user on 2026-12-04, see `dev-log.md` Budget)
- build: web build passes; test: API 41 passed, 0 failed; web 46 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `f2af7f2` | 1. Dependencies | conforms; Faker pinned exactly, `rrule` ^2.8.1 |
| 2 | `ec8a8e6` | 2. Calendar-day helpers | conforms; offset re-read checked by hand for 25 Oct 2026 and 28 Mar 2027 (Bucharest): local midnight both times; see F2 |
| 3 | `a337c37` | 3. recurrence.js | conforms; no `tzid`, floating `dtstart`, `.after()` strictly after, unknown type throws; T1/T2 match the plan's expected instants |
| 4 | `c09d62d` | 4. Generator, 5. History | conforms; merged steps and the `ID_PATTERN` export moved earlier are justified. Elastic: latest day = offset − everyDays ≤ −1, so `nextDueAt` = latest + everyDays holds; fixed: first occurrence ≥ today equals `nextDueAt(rule, lastDoneAt)`; history window [−59, −1]. See F1 |
| 5 | `c6e1efc` | 6. replaceHousehold | conforms; writes built before `recursiveDelete`, chunks of `MAX_BATCH`; T6 crosses a batch boundary (504 writes) |
| 6 | `d0779f5` | 7. Command | conforms; both guards before any `getDb` (DATA-7); the extra prefix test is a data-protecting error case (TEST-3) |
| 7 | `8cbf0d0` | 8. Scripts, ignore, export | conforms; `test` script unchanged, `emulator-data/` ignored |
| 8 | `39ab2d2` | placeholder marker | conforms; `TODO(TD-seed-data-1)` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/seed/households.js:27` | `generateDemoHouseholds` is documented as pure but reseeds the shared module-level `fakerRO` instance; another caller of `fakerRO` in the same process would see its sequence reset | JS-8 | Use a private instance (`new Faker({ locale: [ro, en, base], seed })`) or reword the comment to "deterministic" |
| F2 | nit | `api/src/dates.js:30` | `zoneOffset` builds a new `Intl.DateTimeFormat` on every call; one generation takes about 0.7 s (T3: 1.4 s for two runs), mostly in these constructions | — | Cache one formatter per time zone (a `Map`) when `daily-plan-api` reuses `startOfDay` on a request path |

No blocker, major or minor findings. Checked without findings: DATA-1 (all writes through `replaceHousehold`), DATA-7 (host and `demo-` guards), DATA-9 (calendar days, Timestamps), data shapes against the ARCHITECTURE data model, the web's handling of `recurrence.type === "fixed"` (`ChoreRow.vue` shows no text, tested), IDs against `ID_PATTERN`, no leftovers or debug output.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-seed-data-1)
- Accepted as debt in this review: F1, F2

## Decision

Approved: continue with task-testing. The manual R13 points the dev log leaves open (`npm run seed` through `.env`, `--export-on-exit` on Ctrl+C on Windows, `demo-studio` and `catalog*` after a restart) are for task-testing.
