---
task: chores-fixed-rule-yearly
artifact: pr
branch: chores-fixed-rule-yearly
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/71
---

# feat(chores): yearly fixed rules in the chore form

## Summary

A member can now create and edit a chore that repeats once a year, or every 2 years, on a set day (for example 15 March). Chore rows show the rule as text in Romanian and English. Until now only the API accepted yearly rules; the form showed them as read-only. Web only, no API change, no new dependency.

## Changes

- `web/src/fixedRule.js`: parses, builds and describes one yearly shape, `FREQ=YEARLY[;INTERVAL=2];BYMONTH=m;BYMONTHDAY=d`, with d up to the month's length in a common year (February 28). New exports `MAX_YEAR_INTERVAL`, `daysInMonth`, `monthNames`; `defaultFixed` adds `yearMonth` and `yearDay` (29 February gives 28). `BYMONTH` in a weekly or monthly rule is still refused. Other yearly rules (no `BYMONTH`, lists, `BYDAY`, day -1, 29 February, interval above 2) stay read-only and are kept.
- `web/src/choreForm.js`: `yearInterval` in the form, `checkYearly` (a day that exists in the picked month, interval 1 or 2), interval picked per mode, error keys `yearDay` and `yearInterval`.
- `web/src/components/ChoreYearlyFields.vue` (new): month, day and interval selects; the day list follows the month's length, and a month change lowers a missing day to the month's last day.
- `web/src/components/ChoreRepeatFields.vue`, `ChoreFormDialog.vue`: a third mode button, Yearly (44 px), and the three new models.
- `web/src/i18n/locales/rooms/en.json`, `ro.json`: row text ("Every 2 years on March 15" / "La 2 ani, pe 15 martie"), labels and errors.
- Tests: `fixedRule.spec.js`, `choreForm.spec.js`, `RoomView.spec.js` (T1–T9).
- Size: 188 insertions + 14 deletions of production code in 7 files (locales included).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, API and web app running, as in `AGENTS.md`):

- In a room: Add chore → On fixed days → Yearly. The month and day start from today; with the clock at 2028-02-29 they show 28 February.
- The day select lists 1–30 for April and 1–28 for February; 31 January, then February, gives 28.
- 15 March every 2 years saves `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15`; every year leaves out `INTERVAL`. The row reads "La 2 ani, pe 15 martie" / "Every 2 years on March 15".
- Editing such a chore fills the fields; changing only the title sends a PATCH without `recurrence`.
- `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29`, `INTERVAL=3`, or `BYDAY=-1SU` open read-only ("On fixed days") and are kept after a title edit.
- An API 400 for `recurrence` shows under the yearly fields, and the dialog stays open.
- At 360 px width the Weekly / Monthly / Yearly toggle fits without overflow, in both languages.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 257, web 478 passed; 13 exploratory checks) |

## Tech debt

- None. Accepted in review: `ChoreFormDialog.vue` at 201 lines (VUE-1 says about 200); a later task that adds fixed models should group them into one object model.

## Follow-ups

- chores-fixed-rule-yearly-weekday: yearly on the nth weekday of a month (for example the last Sunday of March), only if wanted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnyWtfbmtBrf4LeQHCk
