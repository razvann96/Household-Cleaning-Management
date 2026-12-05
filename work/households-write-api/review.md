---
task: households-write-api
artifact: review
round: 1
plan_version: 2
reviewed_commit: f322bf9    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: households-write-api, round 1

## Reviewed

- `git diff main...f322bf9`: 19 files, +1347 / -53 lines (production code: 11 files incl. 2 name data files; tests: 3; task files: 5)
- build: web build passes; test: API 60 passed, 0 failed; web 71 passed, 0 failed; lint: no problems (API and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `ee97598` | 1. Names copy (R3) | conforms; T3 deep-equals both locales |
| 2 | `49d6b85`, `dc20151` | 2. `dates.js` cache | conforms; deviation (`formatter(locale, options)`, key ignores options) justified and commented; zones reaching it are validated or stored, so the map stays bounded |
| 3 | `c39d551` | 3. Shared builder | conforms; Faker call order kept (one `arrayElement` per chore, before `withFixedRules`), Step 0 hash equal per dev-log; `build.js` has no Faker import |
| 4 | `5016a18` | 4. Staggered first due days (R4) | conforms to plan v2 (C1); `today` from `dayKey(now, timezone)`; T4 covers the spread, the bounds, determinism and the fixed branch |
| 5 | `cf57b9d` | 5. Validation (R5) | conforms; pattern plus `resolvedOptions()` refuses `+01:00`, canonicalises case; non-strings fail every check; unknown fields dropped |
| 6 | `0405623` | 6. Storage (R1, R6â€“R8) | conforms; all reads before writes; only `users.js` touches `users/{uid}` (DATA-1); `tx.update` writes only parsed fields (DATA-6); see F1 |
| 7 | `121a3e1` | 7. Routes (R1, R2, R5â€“R8) | conforms; PATCH order 401 â†’ 404/403 â†’ 403 â†’ 400; `build` runs inside the transaction; see F2, F3 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `api/src/db/households.js:101` | A time zone change writes one update per chore in one transaction with no check against the 500-write limit. Today the maximum is 85 chores (house template), but once `chores-write-api` lets households grow, a household with more than 499 dated chores would fail the PATCH with 500. | DATA-5 | When chores can be added (`chores-write-api`): cap chores per household below the limit, or re-anchor in chunked batches after the household update, and record the choice in `docs/ARCHITECTURE.md`. Accepted as debt. |
| F2 | nit | `api/src/routes/households.js:52` | `const { uid, name, email } = req.user` sits next to `input`, which also carries a `name` (the household's); correct, but two meanings of `name` in one handler. | JS-1 | Rename to `userName` (or read `req.user.name` inline) when the file is next touched. |
| F3 | nit | `api/test/households-write.test.js:173` | The 11th-household 409 test checks the status but not that nothing was written for `MANY` (the no-profile case does check it). | TEST-3 | Assert that the count of households with `ownerId: MANY` is still 10. |

## Previous findings

None (first round).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (the plan has no placeholders; no `TODO(TD-â€¦)` in the diff)
- Accepted as debt in this review: F1, F2, F3

Notes: production code is about 396 added lines, over the ~300 budget; the dev-log records that the user accepted the overshoot instead of splitting out PATCH. The dev-log's one unexplained early failure of `households.test.js` did not recur in this run.

## Decision

Approved: no blocker or major finding. Continue with task-testing; task-doc-updates carries F1â€“F3 into `docs/TECH_DEBT.md`.
