---
task: account-delete-api
artifact: review
round: 1
plan_version: 1
reviewed_commit: cd9f3e9    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: account-delete-api, round 1

## Reviewed

- `git diff main...cd9f3e9`: 13 files, +899 / -3 lines (production code: 7 files, +149 / -3)
- build: none (API only); test: 257 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `964a882` | 1. `authTime` in `req.user` | conforms; `upsertProfile` still takes only `uid`, `email`, `name` |
| 2 | `18b3720` | 2. Store methods | conforms; paging loops end when a page is short and skip empty commits (critique suggestion); `FieldPath("minutes", uid)` used for read, filter and delete; `deleteCompletion` skips the stats read and write for `by.uid` null, so no `"null"` key (R9, T6) |
| 3 | `ba25172` | 3. The route, 4. Wiring | conforms; steps 3 and 4 in one commit, justified (the route needs the wiring); member count from `Object.keys(members)` (API-9: `memberIds` not exposed), with `removeMember`'s `conflict: "sole"` as the fallback; tests T1–T4 in this commit, T5–T6 in increment 2 |

Checked across increments:

- R1: the 403 check runs before any read or write; `!(age <= …)` also rejects a missing `auth_time` (NaN).
- R3–R5: anonymize before `removeMember`, so a retry still sees the household in the profile; `removeMember` with `by: uid` cannot answer `forbidden`; `notMember` and `null` end the step, `sole` falls through to the whole delete.
- R8: order invites → households → profile → Auth user; every store method is idempotent (`recursiveDelete`, `deleteFiles` with prefix, `auth/user-not-found` ignored); T4 shows the retry.
- SEC-5, SEC-9: every ID comes from `req.user.uid` or the server-written profile; the prefix ends with `/` (T2 checks a neighbour object survives).
- DATA-1: all persistence in the stores; JS-7 exception commented.
- Other stored references to the uid: completions `by`, stats `minutes`, `members`/`memberIds`/`ownerId`, chore `assignee`, invite `createdBy`: all covered.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| none | | | | | |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-account-delete-api-1 has no code marker by design: the web is not touched; recorded in the plan and `tech-debt.md`)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
