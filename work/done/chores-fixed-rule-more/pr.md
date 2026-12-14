---
task: chores-fixed-rule-more
artifact: pr
branch: chores-fixed-rule-more
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/70
---

# feat(chores): monthly nth-weekday and interval rules in the chore form

## Summary

A member can create and edit a chore that repeats on the nth weekday of the month (for example the 2nd Tuesday, or the last Friday) or every 2–12 months. Chore rows show these rules as text in Romanian and English. Until now only the API accepted these rules; yearly rules stay read-only and move to the follow-up `chores-fixed-rule-yearly`. Web only: no API change, no new dependency.

## Changes

- `web/src/fixedRule.js`: parses, builds and shows two more monthly shapes: the nth weekday (`BYDAY=2TU`, `BYDAY=-1FR`) and `INTERVAL` 1–12 for both monthly kinds (`INTERVAL` written only above 1); defaults for the nth weekday from the household's today (days 29–31 give "last"); other rules (lists, `5FR`, `BYSETPOS`, yearly…) still parse to `null` and stay read-only and kept.
- `web/src/choreForm.js`: form fields `monthlyKind`, `ordinal`, `weekday`, `monthInterval`; `checkMonthly` checks only the shown kind; PATCH sends `recurrence` only when the canonical rule changed.
- `web/src/components/ChoreMonthlyFields.vue` (new): "On day N" / "On the nth weekday" toggle (44 px), month-day select and day 29–31 hint (moved), ordinal and weekday selects, interval select.
- `web/src/components/ChoreRepeatFields.vue`, `ChoreFormDialog.vue`: render the new component and pass its four models.
- `web/src/i18n/locales/rooms/en.json`, `ro.json`: ordinals, labels, errors and plural row texts ("Every 3 months on the second Tuesday" / "La 3 luni, în a doua marți").
- Size: 7 production files, 358 changed lines (the user accepted an overrun of the ~300-line budget when Yearly was split off).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from `test-report.md`), with the emulators, API and web app started:

- In a room: Add chore → On fixed days → Monthly → On the nth weekday: the ordinal and weekday start from today (2026-12-14 → 2nd Monday); last Friday every 3 months saves `FREQ=MONTHLY;INTERVAL=3;BYDAY=-1FR` and the row reads "La 3 luni, în ultima vineri".
- Edit that chore and change only the title: the PATCH body has no `recurrence`.
- A chore with `FREQ=MONTHLY;BYDAY=FR,1FR` or a yearly rule opens read-only as "On fixed days".
- At 360 px width the kind toggle fits without overflow, in both languages.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- `chores-fixed-rule-yearly`: Yearly in the toggle, month and day (day list follows the month's length), defaults from today, yearly text in rows.
