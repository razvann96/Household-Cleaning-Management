---
task: vacation-mode
artifact: review
round: 1
plan_version: 1
reviewed_commit: cfb8edc    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: vacation-mode, round 1

## Reviewed

- `git diff main...cfb8edc`: 14 files, +825 / -20 lines (production: 6 files, +145 / -17)
- build: `web` built (chunk-size warning only, unchanged); test: API 179 passed, 0 failed; web 241 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `3e0bf0c` | 1. Validate `away`, 2. Clock for the me router | conforms; merging steps 1 and 2 is justified (GIT-3: step 1 alone breaks the call in `me.js`); `isDay` runs before `addDays`; rebuilt `{ from, to }` (SEC-9); the fixed `NOW` (23:30 UTC) proves the UTC day |
| 2 | `5b1f81b` | 3. Store | conforms; `FieldValue.delete()` stays in the store; `pickAway` on both read paths keeps stray fields inside (API-9); `getAwayPeriods` returns only periods |
| 3 | `ebbfe24` | 4. Pure plan logic | conforms; `heldBack` matches R6 (checked: 4 chores, k = 2 → entry days to+1, to+1, to+2, to+2); `n = 0` is safe; the away-day return keeps `budget`/`used`/`left`; `buildPlan` stays pure (JS-8) |
| 4 | `9d1a60f` | 5. Plan route | conforms; deviation (only due chores' assignees are read) is justified: only due chores can be candidates; the caller's period comes from the profile already read; no other member's period reaches the response |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| None | | | | | |

Checked without a finding: day keys compared as strings (DATA-9); `away: null` the only accepted `null`; an extra or `__proto__` key fails the two-key check; missing profiles skipped (T8); no new dependency; no debug output or dead code; tests T1–T8 each map to their requirement and use their own uids and households (TEST-4). The `getAwayPeriods` empty-list guard has no test, which TEST-3 allows (no security or data risk).

## Previous findings

— (round 1)

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed; no `TODO(TD-vacation-mode-…)` in the code)
- Accepted as debt in this review: none

## Decision

approved: continue with task-testing.
