---
task: members-manage-api
artifact: review
round: 1
plan_version: 2
reviewed_commit: 9f54e19    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: members-manage-api, round 1

## Reviewed

- `git diff main...9f54e19`: 10 files, +791 / -14 lines (production: 4 files, +180 / -14)
- build: none (API only); test: API 251 passed, 0 failed; web 364 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `c2ea40b` | 1. Profile unlink | conforms; the comment states the existing-profile duty |
| 2 | `aaf87f3` | 2. `removeMember` | conforms: checks on the snapshot in D44 order, `memberIds.includes` before the uid becomes a path or document ID (SEC-9), all reads before the first write (DATA-5) |
| 3 | `504ffb5` | 3. `ownerId` in `updateHousehold` (+ PATCH part of step 5) | conforms; owner recheck before membership; empty `pairs` writes nothing; snapshot not mutated. The moved route change is justified (GIT-3) |
| 4 | `266ae4b` | 4. Parser | conforms; `{}` still 400 (TEST-7) |
| 5 | `87c84cd` | 5. Routes (DELETE) | conforms; no `router.param` for `memberId`; status mapping as planned |
| 6 | `09ffc9c` | 6. Tests, then lint | T1–T8 present and check the stored documents, not only the status |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | None | — | — |

Checked across increments: concurrent leaves serialize in the transaction (the second sees one member → 409); a caller removed after `requireMember` is caught by the snapshot checks (403 or 404); `FieldPath` is used for every uid-keyed field; the only caller of `updateHousehold` is updated; no debug output or dead code.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none introduced)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing. The once-seen `history-api.test.js` failure noted in `dev-log.md` did not recur in this run.
