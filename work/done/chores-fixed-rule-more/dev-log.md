---
task: chores-fixed-rule-more
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-fixed-rule-more

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan steps "1–3. fixedRule.js", "4. choreForm.js", "7. Locales"

- Commit: `ceb732f` feat(chores): parse, build and show monthly nth-weekday and interval rules
- Changes:
  - `web/src/fixedRule.js`: `parseMonthly` (nth weekday `ORDINAL_DAY`, or month day); `INTERVAL` 1–12, weekly capped by `MAX_WEEK_INTERVAL`; each parse result holds only its shape's fields; `buildRule` writes `INTERVAL` for monthly and `BYDAY=<n><WD>`; `defaultFixed` gives `monthlyKind`, `ordinal`, `weekday` from today (2024-01-01 without today); `monthlyText` with plural `n`; exports `ORDINALS`, `ordinalKey`, `MAX_WEEK_INTERVAL`, `MAX_MONTH_INTERVAL`
  - `web/src/choreForm.js`: `toForm` lays the parsed fields over `defaultFixed(today)`, splits `interval` into `weekInterval` / `monthInterval`; `checkMonthly` (interval, then day or nth weekday of the shown kind); `fixedOf` spreads the form; error keys `monthInterval`, `monthWeekday`
  - `web/src/i18n/locales/rooms/en.json`, `ro.json`: plural `fixedMonthly`, `fixedMonthlyLast`; `fixedMonthlyWeekday`, `ordinal.*`, `form.monthlyKind.*`, three labels, two errors, as Step 7
- Decisions: none
- Tests: T1 (round trips incl. `INTERVAL=1` dropped, `BYDAY=2TU;INTERVAL=3` reordered; old `toEqual` shapes updated), T2 (refused list per plan), T3 (en and ro texts for nth weekday, last Friday, every 2 months), T4 (`defaultFixed` on 2026-12-14, 2026-12-29, none), T5 (`monthInterval` 13, ordinal 5, valid nth weekday, hidden fields not checked in either kind)
- Review focus: `parseFixedRule` refusal paths (R6): `BYDAY=FR`, lists, `5FR`, `BYDAY` with `BYMONTHDAY`, weekly `INTERVAL=5`; `toForm` spread order (parsed wins over defaults, `mode`/`interval` pulled out); `fixedOf` spreading the whole form into `buildRule` (it reads only named fields); requirement IDs in comments: the rewritten `fixedRule.js` header cites this task's scope (R5, R6), while `choreForm.js` keeps the earlier task's numbering (R7 for read-only rules), as in the rest of that file
- Deviation from the plan: steps 1–4 and 7 in one commit: parse results without `monthDay: null` break `toForm` and the plural text needs the locales, so a commit per step would leave tests failing (GIT-3). `ChoreRow.spec.js` fixture changed from `BYDAY=1FR` (now supported) to `BYDAY=FR,1FR` to keep testing the generic text; no behavior change

## Increment 2: plan steps "5. ChoreMonthlyFields.vue", "6. ChoreRepeatFields.vue and ChoreFormDialog.vue"

- Commit: `dbd2b69` feat(chores): edit the monthly nth weekday and interval in the chore form
- Changes:
  - `web/src/components/ChoreMonthlyFields.vue` (new, 102 lines): kind toggle (`chore-monthly-day|weekday`, 44 px), month-day select and hint moved unchanged, `chore-ordinal`, `chore-month-weekday`, `chore-month-interval`, in the Step 5 order
  - `web/src/components/ChoreRepeatFields.vue`: renders `ChoreMonthlyFields` in place of the month-day select; four more models; `monthDays` and `monthDayHint` removed (134 lines)
  - `web/src/components/ChoreFormDialog.vue`: four more `v-model`s (198 lines)
- Decisions: `ordinal` has no error message of its own; a bad ordinal or weekday both map to `monthWeekday` (the plan's single key), shown under the weekday select. The kind toggle's `aria-label` reuses `form.fixedMonthly` ("Monthly") instead of a new key
- Tests: T6 (add on 2026-12-07: nth weekday hides the month day, starts at 1st Monday; 2nd Tuesday every 3 → POST `FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU`), T7 (400 for recurrence → `chore-fixed-error` shows `fixedRule`, dialog stays open), T8 (edit `BYDAY=2TU;INTERVAL=3`: kind, ordinal, weekday, interval shown; title only → PATCH `{ title }`); helper `selectById`
- Review focus: `fixedSelect` still finds the month-day select first in kind `day` (existing hint and weekly tests pass); `chore-fixed-error` stays after the monthly fields
- Deviation from the plan: steps 5 and 6 in one commit: the new component is only reachable once `ChoreRepeatFields.vue` and the dialog pass its models, so T6–T8 need both (GIT-3)

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 473 passed, 0 failed (61 files) |
| test: `npm --prefix api test` | not run: no API change in this task |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | web: no problems; API unchanged |
| build: `npm --prefix web run build` | succeeds |

Size: `git diff --stat main...HEAD` on production code: 280 insertions + 78 deletions = 358 lines in 7 files; no new dependency. The user accepted an overrun of up to about 50 lines over ~300 (2026-12-14); 358 is about 8 lines above that, mostly Prettier line breaks in `fixedRule.js`. The user decides whether that is acceptable.

Not done in development: the 360 px manual check of the kind toggle (VUE-6), handed to task-testing.

## Notes for testing

- Start the emulators, API and web app (`AGENTS.md`, start). In a room: Add chore → On fixed days → Monthly → On the nth weekday; the ordinal and weekday start from the household's today (days 29–31: "last").
- Edit a chore whose rule is `FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3` (from the form or seeded): the fields show it; the row reads "Every 3 months on the second Tuesday" / "La 3 luni, în a doua marți".
- Rules still read-only: yearly, `BYDAY=FR,1FR`, `5FR`, `BYSETPOS`, `BYMONTH`.
- Manual check from the plan: at 360 px width the kind toggle fits or wraps without overflow (VUE-6).
