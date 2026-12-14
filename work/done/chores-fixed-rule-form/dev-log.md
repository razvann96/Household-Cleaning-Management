---
task: chores-fixed-rule-form
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-fixed-rule-form

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `fixedRule.js`" (and part of step 6)

- Commit: `ab115be` feat(chores-fixed-rule-form): parse, build and format fixed repeat rules
- Changes: `web/src/fixedRule.js`: new pure module with `WEEKDAYS`, `parseFixedRule`, `buildRule`, `defaultFixed`, `weekdayNames`, `fixedRuleText`; `web/src/i18n/locales/rooms/{en,ro}.json`: the three row keys `rooms.chore.fixedWeekly`, `fixedMonthly`, `fixedMonthlyLast`
- Decisions: `parseFixedRule` as in the plan's snippet, checking `BYMONTHDAY === undefined` / `BYDAY === undefined` instead of falsiness; `buildRule` accepts the interval as a number or text (`Number(interval) === 1`); comment on `defaultFixed` without today (critique suggestion)
- Tests: T1 (two tests: both shapes read canonically and written back; nine refused rules, including a duplicate weekday and `undefined`), T2 (`fixedRuleText` in en and ro with `global.t`, interval 1 and 2, day 15, last day, `null` for `BYDAY=1FR`)
- Review focus: the parser's strictness (every part other than FREQ, INTERVAL, BYDAY, BYMONTHDAY gives `null`; monthly with INTERVAL≠1 is refused); the vue-i18n call `t(key, named, plural)`
- Deviation from the plan: step 6's row keys come here, because T2 needs them; the form keys come with increment 3. No impact on the result

## Increment 2: plan step "2. `choreForm.js`"

- Commit: `00013cf` feat(chores-fixed-rule-form): check, send and diff fixed rules in the chore form
- Changes: `web/src/choreForm.js`: `toForm(chore, today)` with `fixedMode`, `weekdays`, `weekInterval`, `monthDay`, `fixedLocked`; four new `ERROR` keys; `checkFixed` (called by `checkForm`); `recurrenceOf` for `"fixed"`; `sameRecurrence` and the canonical diff in `choreChanges`; `apiFieldErrors` maps `recurrence` to `fixedRule` in fixed mode
- Decisions: the fixed checks are a separate function `checkFixed` (JS-4), so `checkForm` does not grow; the monthly check accepts -1 or `inRange(1, 31)`
- Tests: T3 (seeded from 2026-12-13 = Sunday, a stored weekly rule fills the fields, `FREQ=MONTHLY;BYDAY=FR,1FR` locked), T4 (no weekday + interval 5, day 32, -1 valid, hidden weekly fields in monthly mode and a locked rule not checked), T5 (POST bodies for weekly Mon+Thu every 2 weeks and monthly last day), T6 (replaces the "never a fixed rule" test at line 100: `TH,MO` and `INTERVAL=1` give no recurrence, a changed weekday and elastic → fixed send it, locked never), T7 (fixed mode maps to `fixedRule`)
- Review focus: `choreChanges` compares `recurrenceOf(form)` with `recurrenceOf(toForm(chore))`; for an elastic chore without `everyDays`, `toForm` gives 7, as before; a chore without `recurrence` always sends it
- Deviation from the plan: none

## Increment 3: plan steps "3. `ChoreRepeatFields.vue`", "4. `ChoreFormDialog.vue`" and the rest of step 6

- Commit: `1f9902e` feat(chores-fixed-rule-form): edit weekly and monthly fixed days in the chore dialog
- Changes: `web/src/components/ChoreRepeatFields.vue`: props `locked` and `errors`, four new models, third toggle button, Weekly / Monthly toggle, seven weekday buttons, week interval and month day selects, the hint for days 29–31, the error line `chore-fixed-error`; `web/src/components/ChoreFormDialog.vue`: `today` before `toForm`, new v-models, `:locked` and `:errors`, the `fixed` computed removed; `web/src/i18n/locales/rooms/{en,ro}.json`: the form and error keys of step 6
- Decisions: the weekday group's `aria-label` is `rooms.chore.form.weekdays` and the weekday buttons have `min-width="44"` (critique suggestions); the mode toggle is labelled with `repeatFixed`; the weekday toggle is not `mandatory`, so emptying it reaches the check (R5)
- Tests: T8 (read-only test now with `FREQ=MONTHLY;BYDAY=FR,1FR`), T9 (add dialog, seeded Monday on 2026-12-07: no weekday → no POST and `chore-fixed-error`; then Mon+Thu every 2 weeks → POST `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH`), T10 (hint for day 30, not for 15), T11 (edit a `FREQ=WEEKLY;BYDAY=MO` chore: fields filled; PATCH with Friday added answers 400 `{ recurrence }` → `fixedRule` message, no general message, no API text)
- Review focus: switching the mode of a stored rule: a weekly chore switched to Monthly has no day selected (`monthDay: null`) and a monthly one switched to Weekly has no weekday; the checks catch both (R5), following the plan; component sizes: `ChoreRepeatFields.vue` 140 lines, `ChoreFormDialog.vue` 194 (VUE-1)
- Deviation from the plan: steps 3 and 4 share one commit, because renaming the props `fixed` → `locked` and `error` → `errors` breaks the dialog without step 4 (GIT-3: tests pass after every commit). T9 checks the empty weekday before the POST, since the dialog closes after a successful save

## Increment 4: plan step "5. `ChoreRow.vue`"

- Commit: `7f085dc` feat(chores-fixed-rule-form): show a fixed rule's days in the chore row
- Changes: `web/src/components/ChoreRow.vue`: `fixed` → `fixedRuleText(...) ?? t("rooms.chore.fixed")`; the comment pointing to this task replaced. Closes TD-rooms-chores-views-3
- Decisions: none
- Tests: T12 (modifies the test at line 72: "Every week on Monday" for `FREQ=WEEKLY;BYDAY=MO`, "On fixed days" for `FREQ=MONTHLY;BYDAY=1FR`)
- Review focus: the row also renders on the All chores page and in the overview; both use the same computed
- Deviation from the plan: none

## Increment 5: fix found before review: `apiFieldErrors` for a locked rule

- Commit: `cd10b7c` fix(chores-fixed-rule-form): keep the general message for a recurrence error on a locked rule
- Changes: `web/src/choreForm.js`: the `fixedRule` mapping also requires `!form.fixedLocked`
- Decisions: a locked rule renders no fixed fields, so an error mapped to them would be invisible and would also suppress the general message; the API cannot answer it today (a locked rule is never sent), so this is a guard
- Tests: T7 gets one more `expect`: a locked form gives `{}`
- Review focus: none beyond the guard
- Deviation from the plan: the plan's step 2 mapped every fixed-mode `recurrence` error; small, no scope change

## Budget

Production code: 378 changed lines in 7 files (`fixedRule.js` 121, `ChoreRepeatFields.vue` 109, `choreForm.js` 94, locales 30, dialog 14, row 10), above the ~300 budget and the plan's ~240; much of it is Prettier wrapping and comments. The user accepted the overrun on 2026-12-13 instead of splitting the task. No new dependency.

## Commands

| Command | Result |
| --- | --- |
| test (web): `npm --prefix web run test:unit -- --run` | 468 passed, 0 failed (61 files) |
| test (api): `npm --prefix api test` | 257 passed, 0 failed (API unchanged; run once) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md` start); Add chore → Repeat → On fixed days starts with the household's today: its weekday and its day of the month.
- At 360 px in Romanian: the three Repeat labels and the seven weekday buttons wrap (`flex-wrap h-auto`, weekday buttons 44 px wide); every target is 44 px high.
- Switching an edited weekly chore to Monthly shows an empty day select (and a monthly one switched to Weekly no weekday): saving shows the field's message.
- A saved weekly chore (for example Mon + Thu every 2 weeks) should appear on those days in the calendar; a monthly chore on day 31 skips shorter months (hint shown).
- A chore with another fixed rule (seed `FREQ=MONTHLY;BYDAY=1FR`) keeps the read-only "On fixed days" text in the dialog and in the row.
