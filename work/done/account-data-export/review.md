---
task: account-data-export
artifact: review
round: 1
plan_version: 1
reviewed_commit: 5f64c06    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: account-data-export, round 1

## Reviewed

- `git diff main...5f64c06`: 10 files, +764 / -2 lines (production code: 4 files, +111 / -2)
- build: none (API only, web untouched); test: API 207 passed, 0 failed; web 249 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `2a1c838` | 1. Store reads | conforms: `listMemberCompletions` goes through `toCompletionRecord` (no `previous`, `applied`, photo `path`); `listMemberMinutes` masks `minutes.<uid>` so other members' minutes are never read; `listInvitesByCreator` returns `householdId` + `toInvite`, never `tokenHash` |
| 2 | `05493a7` | 2. Wiring, 3. The route | conforms: profile read and 404 before any other read (R4); membership check before any subcollection read (R5); only `members[uid].role` leaves `members`; `Cache-Control: no-store`; file name without uid or e-mail. Steps 2 and 3 in one commit and the explicit invite pick instead of rest-destructuring are justified in the dev log |
| 3 | `709815e` | 4. Tests | conforms: T1–T6 as planned, own IDs (TEST-4), idempotent fixture; T2 checks the raw body for B's uid and name; T4 proves R4 with method-less stores; T3 also guards the photo `path` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| None | | | | | |

Checked without a finding: error handling (Express 5 forwards rejected handlers to the error handler); chore records carry no other member's data (only `assignee`, filtered to the caller); invites of a household the caller left are left out, consistent with R2's per-household grouping; `members[uid].role` on corrupt data is an accepted plan risk; no debug output, dead code or unused files; size within the budget (111 lines vs. ~85 estimated, 4 files, no dependency).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
