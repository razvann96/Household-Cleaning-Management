---
task: account-data-ui
artifact: review
round: 2
plan_version: 1
reviewed_commit: 48e5e32    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: account-data-ui, round 2

## Reviewed

- `git diff main...48e5e32`: 22 files, +1261 / -17 lines (production code: 8 files, 312 insertions and 14 deletions; 2 locale files); this round: `1be7361` (2 files)
- build: built; test: web 424 passed, 0 failed (58 files); API not touched since round 1 (257 passed), not rerun; lint: web no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–6 | `717dbc0` … `8b24df2`, `2e14442` | steps 1–7 | reviewed in round 1, unchanged |
| 7 | `1be7361` | X1 (test report round 1) | conforms; the quoted group is tried first, the unquoted one stops at `;`, whitespace or `"`; `filename*=` does not match `filename=` and falls back to the local date, as the dev log records; a malformed `filename="…` with no closing quote also falls back. T2's new case uses a day different from `today`, so it fails on the old regex |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/stores/__tests__/auth.spec.js:178` | R7's API-error case has no store test (round 1) | TEST-3 | Accepted as debt in round 1 |
| F2 | nit | `web/src/components/AccountDataSettings.vue:128` | The dialog can be closed while the popup or the DELETE is pending (round 1) | — | Accepted as debt in round 1 |
| F3 | nit | production diff | About 326 changed lines, over the budget's "about 300" (round 1: 324; +2 with this fix) | AGENTS.md budget | none |
| F4 | nit | `web/src/push.js:92` | The doc comment of `forgetThisDevice` sits above `thisDeviceSubscription()` (round 1) | JS-5 | Accepted as debt in round 1 |

## Previous findings

- X1 (test report round 1): fixed in `1be7361`, covered by the extended T2.
- F1, F2, F4: accepted as debt in round 1, not changed in this round; F3 needs no change.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1, F2, F4 (unchanged from round 1)

## Decision

Approved: continue with task-testing (round 2: E5 with the unquoted header; R3 on a real iPhone home-screen app if available, else recorded as not verified).
