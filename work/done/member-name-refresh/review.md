---
task: member-name-refresh
artifact: review
round: 1
plan_version: 2
reviewed_commit: 6e9e8dc    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: member-name-refresh, round 1

## Reviewed

- `git diff main...6e9e8dc`: 3 code files, +179 / -1 lines (production: 2 files, +40 / -1; test: 1 file, +139)
- build: none needed (`web/` unchanged from `main`); test: API 266 passed, 0 failed; web 515 passed, 8 failed (see F1); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `7d81f62` | 1. The households helper | conforms: one `getAll`, reads before writes, `FieldPath("members", uid, "name")` leaves `role` untouched, skips missing, stale (`memberIds`) and equal-name households; empty list guarded |
| 2 | `2c5226a` | 2. Call it from `upsertProfile` | conforms: called in the existing-profile branch before `tx.update(ref, fresh)`, with `householdIds ?? []` and `name ?? email`; profile `displayName` stays `name`; T1–T3 cover R1–R4; T2 proves the token had no `name` claim through the response `displayName` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/__tests__/householdExit.spec.js`, `sessionExit.spec.js`, `web/src/router/__tests__/guard.spec.js` | The full web unit run fails 8 tests (15 s timeouts and follow-on assertions); the same 3 files pass 17/17 run alone. `web/` has no change on this branch, so the flakiness is pre-existing and not caused by this task (also seen in `dev-log.md`, now with `guard.spec.js` too) | TEST-4 | Accepted as debt: task-doc-updates records the flaky parallel web run in `docs/KNOWN_ISSUES.md`; a separate task fixes it |

Checked without findings: the `users.js` ↔ `households.js` import cycle (no top-level use of the other's exports; the whole API suite loads both through `app.js`), DATA-1 (the users store reaches households only through the households store), DATA-5 and DATA-8 (one transaction), SEC: the name still comes only from the verified token, TEST-4 (own uids and household IDs), no debug output or dead code.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1

## Decision

Approved: continue with task-testing.
