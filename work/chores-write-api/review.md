---
task: chores-write-api
artifact: review
round: 1
plan_version: 4
reviewed_commit: 472079c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-write-api, round 1

## Reviewed

- `git diff main...472079c`: 13 files, +1058 / -15 lines (production `api/src`: 5 files, +316 / -15, against the plan's ~310 and the budget's "about 300": accepted, no new dependency)
- build: not run, no file under `web/` changed; test: 86 passed, 0 failed (API; web unchanged); lint: no problems (API ESLint and Prettier)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `969494e` | 1. `recurrence.js` | conforms; T10 |
| 2 | `83b7124` | 2. Body parser | conforms: `checkDueOn` order (pattern, NaN, round trip, range) keeps `addDays` from throwing; `Object.hasOwn` for the assignee; `TODO(TD-chores-write-api-1)`; T8, T9 |
| 3 | `9b03485` | 3. `buildNewChore` | conforms; the explicit pick instead of a spread is justified and gives the field set of `buildChores` plus `lastDoneAt` and `nextDueAt`; see F1 |
| 4 | `e1d1066` | 4. Store | conforms: every read before the first write in `createChore`, `deleteChore`, `createRoom` and `addAppliance` (DATA-5); `choreCount` from the query (+1 / −1); orphan chore deleted without a room update; see F2 |
| 5 | `a1de395` | 5. Routes | conforms: param handlers give 401 → 404 → 403 before the parser (D44, SEC-5, SEC-9); a missing reference answers 400 with `fields`; `withDue` shared with GET; T1–T7 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/catalog/build.js:93` | `const { dueOn, ...fields } = input` builds a rest object only to read fields from it; with the explicit pick, `input.title` … `input.assignee` would do | JS-4 | optional: read from `input` and keep only `dueOn` |
| F2 | nit | `api/src/db/households.js:343` | `createChore` returns `{ conflict: "limit" }` for the chore cap, while `createRoom` and `addAppliance` return `"choreLimit"` for the same cap | JS-1 | optional: return `"choreLimit"` and update the comment |

Checked without finding: `POST /api/households` cannot pass the cap (the whole catalog has 54 chores); body IDs pass `ID_PATTERN` (SEC-9); the assignee is checked against `requireMember`'s member map; completions are untouched on delete (D61); the 201 body equals the listed chore (T1); no stale `MAX_BATCH` reference in the `MAX_ROOMS` comment; no debug output or dead code.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-chores-write-api-1, the only `TODO(` in `api/src`)
- Accepted as debt in this review: none (F1 and F2 are optional nits)

## Decision

Approved: continue with task-testing. The `fixed` criteria of R4, R5 and R6 are tested as the 400 placeholder (plan, Placeholders).
