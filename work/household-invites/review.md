---
task: household-invites
artifact: review
round: 1
plan_version: 2
reviewed_commit: ede552a    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: household-invites, round 1

## Reviewed

- `git diff main...ede552a`: 12 files, +1207 / -8 lines (production code: 6 files in `api/src`, +359 / -8)
- build: none (the web side did not change; the API has no build step); test: 171 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `18fd680` | 1. Pure helpers | conforms; the redaction regex is anchored, case-insensitive and stops at `/`, `?` and `#`, so `:token` replaces only the path segment of `req.originalUrl` |
| 2 | `18c0aee` | 2. Household helpers | conforms; `addMemberInTransaction` uses `FieldPath("members", uid)` and `arrayUnion`. The added `readHousehold` is justified (DATA-1, plan v2's plain-read preview) |
| 3 | `dfc34ac` | 3. Invite store | conforms; accept reads invite → household → profile before any write (DATA-5), membership before profile and cap (R10); `deleteInvite` checks `householdId`; `toInvite` drops `tokenHash` and `householdId` (API-9) |
| 4 | `6090ca7` | 4. Owner routes | conforms; all three routes behind `requireRole("owner")` after `requireMember` (D44, D58); `inviteId` checked against `ID_PATTERN` (SEC-9) |
| 5 | `712d102` | 5. Invites router | conforms; the `token` param handler answers 404 before any store call (R8); name is `name ?? email` (D54) |
| 6 | `a0d9ba3` | 6. App | conforms; the log format no longer contains `:url`; `errorHandler` logs only the error, not the URL, so no other log line carries the token (SEC-10) |
| 7 | `997ab3c` | 7. Tests | conforms; T1–T13 map to R1–R13 and SEC-10; 403/409 tests compare whole documents before and after; T7's throwing store proves no read |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src` (6 files) | 359 added production lines (306 without comments and blank lines), above the plan's ~260 and at the edge of the ~300-line budget; the dev log records and explains it (Prettier wrapping, comments) | `AGENTS.md` increment budget | none; accepted, within "about 300" |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; `tech-debt.md` has none)
- Accepted as debt in this review: none (F1 needs no change)

## Decision

Approved: continue with task-testing.
