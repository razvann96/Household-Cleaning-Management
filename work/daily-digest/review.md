---
task: daily-digest
artifact: review
round: 1
plan_version: 3
reviewed_commit: f2198e9    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: daily-digest, round 1

## Reviewed

- `git diff main...f2198e9`: 13 files outside `work/`, +747 / -57 lines (production: 9 files, ≈415 lines with the move counted on both sides; over the ≈300 estimate, accepted by the user on 2026-12-10, `dev-log.md` Size)
- build: none for the API (web build untouched); test: API 217 passed, web 249 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `e850839` | 1. Shared plan loader | conforms: `withDue` and the route body moved unchanged; `dayKey`, `addDays`, `startOfDay` kept for the calendar route; plan tests unchanged (TEST-7) |
| 2 | `ac9dd8c` | 2. Storage | conforms: empty-result guard before `getAll`; claim in one transaction (DATA-5); `lastDigestDay` outside `toProfile` (API-9) |
| 3 | `10d820f` | 3. Digest logic, pure | conforms: own formatter cache, `h23`; ro plural one/few/other; `minutes ?? 0` justified |
| 4 | `2f69558` | 4. Run, sender, scheduler | conforms: claim before plan read and send (plan Risks); logs carry uid, subscription ID and `statusCode` or `message` only (SEC-10); test-setup deviation justified; see F1 |
| 5 | `d9a1774` | 5. Configuration and start-up | conforms: both R12 checks; key error exits 1 before `listen`, no stack; `stopDigest?.()` on signal |
| 6 | `acbf309` | Tech-debt marker (TD-daily-digest-2) | conforms |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/test/digest-run.test.js:89` | The empty-project test passes only while it runs first in the file; it depends on test order. The plan asks for this order (T5) and the comment says why | TEST-4 | none now; accepted |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-daily-digest-1 in `digest/digest.js`, TD-daily-digest-2 in `db/users.js`; TD-daily-digest-3 has no code to mark, as `dev-log.md` explains)
- Accepted as debt in this review: F1 (nit; no code placeholder)

## Decision

Approved: continue with task-testing.
