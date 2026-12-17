---
task: chores-fixed-rule-yearly
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-fixed-rule-yearly

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan steps "1–3. fixedRule.js", "4. choreForm.js", part of "7. Locales"

- Commit: `db74e55` feat(chores): parse, build and show yearly fixed rules
- Changes:
  - `web/src/fixedRule.js`: `MAX_YEAR_INTERVAL`, `daysInMonth` (2023, February 28), `MONTH` / `POSITIVE_DAY` regexes, `parseYearly`; `BYMONTH` destructured out of `rest`, weekly and monthly branches require it absent; `buildRule` yearly branch before monthly; `defaultFixed` adds `yearMonth`, `yearDay` (clamped); `monthNames`; `yearlyText`; header comment updated
  - `web/src/choreForm.js`: `yearInterval` in `toForm`; `checkYearly` (plan snippet), called before the monthly branch; `fixedOf` picks the interval from a mode map; error keys `yearDay`, `yearInterval`
  - `web/src/i18n/locales/rooms/en.json`, `ro.json`: `chore.fixedYearly` (row text) and `form.error.yearDay`, `form.error.yearInterval`, as Step 7
- Decisions: none
- Tests: T1 (round trip `INTERVAL=2;BYMONTH=3;BYMONTHDAY=15`; reordered rule with `INTERVAL=1` → canonical), T2 (refused list of the plan added; `BYMONTH=12;BYMONTHDAY=14` removed from it, now supported), T3 (en "Every 2 years on March 15", ro "La 2 ani, pe 15 martie", en "Every year on December 1"), T4 (`defaultFixed` 2026-12-15 and 2028-02-29 → 28; `daysInMonth(4)` 30, `(2)` 28; kept `toMatchObject` as the critique suggested), T5 (31 April → `yearDay`, interval 3 → `yearInterval`, valid yearly, weekly mode with a bad hidden `yearDay` → none)
- Review focus: `parseFixedRule` refusal paths (R7): `BYMONTH` with `FREQ=WEEKLY` / `MONTHLY`, lists, `-1`, `BYDAY` in a yearly rule, `INTERVAL=3`; `checkYearly` with a bad month (`daysInMonth(NaN)` → day refused); the yearly branch of `buildRule` coming before the weekly fallback
- Deviation from the plan: steps 1–4 in one commit with the row text and error keys of Step 7: the T3 text needs the locale and `ERROR` names the two new keys, so a commit per step would leave tests failing or keys missing (GIT-3)

## Increment 2: plan steps "5. ChoreYearlyFields.vue", "6. ChoreRepeatFields.vue and ChoreFormDialog.vue", rest of "7. Locales"

- Commit: `9363f54` feat(chores): edit yearly fixed rules in the chore form
- Changes:
  - `web/src/components/ChoreYearlyFields.vue` (new, 55 lines): `chore-year-month`, `chore-year-day` (items 1 to `daysInMonth`), `chore-year-interval` (1 to `MAX_YEAR_INTERVAL`); `watch(yearMonth)` lowers a missing day to the month's last day (R4)
  - `web/src/components/ChoreRepeatFields.vue`: Yearly button (`chore-fixed-yearly`, 44 px); `ChoreMonthlyFields` now `v-else-if`, `ChoreYearlyFields` `v-else`; three models (148 lines)
  - `web/src/components/ChoreFormDialog.vue`: three `v-model`s (201 lines, as the plan's risk accepted)
  - `web/src/i18n/locales/rooms/en.json`, `ro.json`: `form.fixedYearly`, `form.yearMonth`, `form.yearDay`, `form.yearInterval`
- Decisions: the watch assigns only when the day exceeds the new month's length (critique suggestion), so a reopened dialog emits no update. The month select has no error message: a bad month is reported under the day (`yearDay`), the plan's single key
- Tests: T6 (add on 2026-12-07: Yearly hides weekly fields, starts at 12 / 7 / 1; March 15 every 2 → POST `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15`), T7 (April → 30 items; 31 January then February → 28, 28 items), T8 (edit `BYMONTH=3;BYMONTHDAY=15`: Yearly, 3, 15, 1; title only → PATCH `{ title }`), T9 (400 for recurrence → `chore-fixed-error` shows `fixedRule`, dialog open)
- Review focus: `chore-fixed-error` stays after the yearly fields; `fixedSelect` (first select in `ChoreRepeatFields`) unaffected for weekly and monthly tests
- Deviation from the plan: steps 5–7 in one commit: the component is only reachable once the toggle and dialog pass its models, so T6–T9 need all three (GIT-3)

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 478 passed, 0 failed (61 files) |
| test: `npm --prefix api test` | not run: no API change in this task |
| lint: `npm --prefix web run lint` | no problems; API unchanged |
| build: `npm --prefix web run build` | succeeds |

Size: `git diff --stat main...HEAD` on production code: 188 insertions + 14 deletions = 202 lines in 7 files (locales included); no new dependency.

Not done in development: the 360 px manual check of the three-button mode toggle (VUE-6), handed to task-testing.

## Notes for testing

- Start the emulators, API and web app (`AGENTS.md`, start). In a room: Add chore → On fixed days → Yearly; month and day start from the household's today (29 February → 28).
- Pick 31 January, then February: the day becomes 28; April offers 30 days.
- Edit a chore whose rule is `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15`: the fields show it; the row reads "Every 2 years on March 15" / "La 2 ani, pe 15 martie".
- Rules still read-only: `BYMONTH=2;BYMONTHDAY=29`, `INTERVAL=3`, lists, `BYMONTHDAY=-1`, yearly with `BYDAY`.
- Manual check from the plan: at 360 px width the Weekly / Monthly / Yearly toggle fits or wraps without overflow (VUE-6).
