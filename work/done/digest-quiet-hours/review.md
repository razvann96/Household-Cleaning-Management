---
task: digest-quiet-hours
artifact: review
round: 1
plan_version: 1
reviewed_commit: 57f9c85    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: digest-quiet-hours, round 1

## Reviewed

- `git diff main...57f9c85`: 13 files, +545 / -22 lines (code and tests: 8 files, +190 / -22; production: 4 files, about 55 changed lines)
- build: succeeded; test: API 234 passed, 0 failed, web 249 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `44f89b4` | 1. Validation | conforms: `checkQuietHours` uses the type check before the pattern through `checkDigestTime` (SEC-9), rebuilds the object, checks `from !== to` only on valid strings; T2 has six invalid shapes (the non-string one was suggested by the critique) |
| 2 | `898de88` | 2. Storage | conforms: `CLEARABLE` turns `null` into `FieldValue.delete()` only for `away` and `quietHours`; explicit pick in `toProfile` (API-9); T1 also checks the stored document. See F1 |
| 3 | `cd2ec61` | 3. Due check | conforms: `inQuietHours` handles both the same-day window and the one crossing midnight, `to` exclusive; the marker is removed; T3 covers 08:00, 08:59, 09:00 and a later window |
| 4 | `696a283` | 4. Run | conforms: "not due" returns before `claimDigestDay`; T5 checks that nothing is sent and `lastDigestDay` stays unset |
| 5 | `acc4c90` | 5. Tests (TD-daily-digest-F1) | conforms: the test is moved with the same assertion to its own project ID and file, and it closes the db afterwards; nothing about it is weakened (TEST-4, TEST-7) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/db/users.js:95` | The edited comment line is 119 characters long, unlike the comments around it, which wrap at about 100; Prettier does not wrap comments | — | Rewrap the comment when the file is next touched |
| F2 | nit | `api/test/push-api.test.js:10-11` | The comment still names TD-daily-digest-F1, now resolved, as the reason this file avoids `demo-digest-run` (noted in `dev-log.md`) | — | Reword it in task-doc-updates or in a later task |

## Previous findings

None: this is round 1.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none added; the `TODO(TD-daily-digest-1)` marker is removed, and TD-daily-digest-F1 is fixed)
- Accepted as debt in this review: F1, F2

## Decision

Approved: continue with task-testing. For task-doc-updates: record the known limitation (a quiet window from before the digest time past midnight skips that day's digest) in KNOWN_ISSUES.
