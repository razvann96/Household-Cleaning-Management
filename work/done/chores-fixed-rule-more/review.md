---
task: chores-fixed-rule-more
artifact: review
round: 1
plan_version: 2
reviewed_commit: aa0c951    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-fixed-rule-more, round 1

## Reviewed

- `git diff main...aa0c951`: 16 files, +827 / -86 lines (production code: 7 files, +280 / -78 = 358 lines)
- build: succeeds; test: web 473 passed, 0 failed (API not run: no API change); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `ceb732f` | 1–3. `fixedRule.js`, 4. `choreForm.js`, 7. Locales | conforms; refusal paths (lists, `5FR`, `BYDAY` with `BYMONTHDAY`, weekly `INTERVAL=5`, `BYSETPOS`, `BYMONTH`, yearly) all reach `null`; `toForm` spread order lets the parsed fields win; `buildRule` reads only named fields, so spreading the form in `fixedOf` is safe; steps merged with a GIT-3 reason; `ChoreRow.spec.js` fixture change justified |
| 2 | `dbd2b69` | 5. `ChoreMonthlyFields.vue`, 6. `ChoreRepeatFields.vue`, `ChoreFormDialog.vue` | conforms; Step 5 order kept (month-day select first in kind `day`); `chore-fixed-error` stays after the monthly fields; 44 px toggle (VUE-6); components under 200 lines (VUE-1: 102, 134, 198); see F1 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/ChoreMonthlyFields.vue:35` | The moved comment cites "(R4)" from the earlier task's scope; in this task's scope R4 is the nth-weekday defaults, so the ID now misleads in a file created by this task | — | Optional: drop the requirement ID or name the task (`chores-fixed-rule-form` R4) |

Checked with no finding: `checkMonthly` checks only the shown kind (VUE-7); the R5 no-change PATCH works through the canonical rule (T8); Romanian ordinals agree with the feminine weekday names; the interval select keeps values 1–12, as the API allow-list (1–99) accepts. The size, 358 lines, is about 8 above the overrun the user accepted (~350); the dev log raises it for the user.

## Previous findings

None: first round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed; yearly rules stay read-only, R6)
- Accepted as debt in this review: none (F1 is a nit, optional)

## Decision

Approved: continue with task-testing, including the 360 px check of the kind toggle (VUE-6) handed over by development.
