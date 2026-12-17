---
task: chores-fixed-rule-yearly
artifact: review
round: 1
plan_version: 1
reviewed_commit: bd4f809    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-fixed-rule-yearly, round 1

## Reviewed

- `git diff main...bd4f809`: 15 files, +706 / -14 lines (production code: 7 files, 188 + 14 lines, locales included)
- build: succeeds; test (web): 478 passed, 0 failed (61 files); API test not run (no API change); lint (web): no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `db74e55` | 1–4, part of 7 | conforms; merged steps justified (GIT-3). `BYMONTH` leaves `rest` and is refused for weekly and monthly; `parseYearly` refuses `BYDAY`, lists, -1, interval 3+, 29 February and 31 April; `checkYearly` refuses a bad month through `daysInMonth(NaN)` (`inRange` with max NaN is false); yearly branch of `buildRule` comes first |
| 2 | `9363f54` | 5, 6, rest of 7 | conforms; merged steps justified. Toggle is `mandatory`, so the `v-else` for Yearly never shows with no mode; `chore-fixed-error` stays last (R9); the watch assigns only for a missing day; dialog at 201 lines, as the plan's risk accepted (VUE-1) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/fixedRule.js:3` | The header comment now cites R7 (this task's scope) for read-only rules, while `ORDINAL_DAY` (line 11) still cites R6 of an earlier scope for the same idea; requirement IDs in comments drift between tasks | JS-5 | None required; accepted |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1 (nit, no tracking needed)

## Decision

Approved: every plan step has an increment, tests T1–T9 check the requirements, no security impact (web only, the API allow-list still checks the rule). Continue with task-testing, including the 360 px check of the three-button toggle (VUE-6).
