---
task: chores-fixed-rule-form
artifact: pr
branch: chores-fixed-rule-form
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/69
---

# feat(chores-fixed-rule-form): fixed repeat rules in the chore form

## Summary

A member can now create and edit a chore that repeats on fixed calendar days from the web app: chosen weekdays every 1–4 weeks, or one day of the month (1–31 or the last day). Chore rows show the rule as readable text in Romanian and English. Until now only the API could create these rules. Fixed rules of other shapes (yearly, nth weekday, BYSETPOS…) stay read-only and are kept. No API change.

## Changes

- `web/src/fixedRule.js` (new): pure `parseFixedRule` (strict: the two supported shapes only, anything else gives `null`), `buildRule` (canonical text: Monday-first weekdays, no `INTERVAL=1`), `defaultFixed` (seeded from the household's today), `weekdayNames` and `fixedRuleText` (`Intl.DateTimeFormat` and `Intl.ListFormat`, plural through vue-i18n).
- `web/src/choreForm.js`: fixed fields in the form (`fixedMode`, `weekdays`, `weekInterval`, `monthDay`, `fixedLocked`), their checks (`checkFixed`), the POST body, a canonical diff so a title-only edit never resends an unchanged rule, and an API 400 on `recurrence` mapped to the fixed fields (not for a locked rule).
- `web/src/components/ChoreRepeatFields.vue`: third Repeat choice "On fixed days", Weekly / Monthly toggle, seven 44 px weekday buttons, week interval and month day selects, hint for days 29–31, one error line; toggles wrap at 360 px.
- `web/src/components/ChoreFormDialog.vue`: `today` set before `toForm`, the new v-models, `locked` and `errors` props.
- `web/src/components/ChoreRow.vue`: the rule's text, else "On fixed days". Closes TD-rooms-chores-views-3.
- `web/src/i18n/locales/rooms/en.json`, `ro.json`: row, form and error texts.
- Tests: `web/src/__tests__/fixedRule.spec.js` (new), `choreForm.spec.js`, `views/__tests__/RoomView.spec.js`, `components/__tests__/ChoreRow.spec.js`.

Production code: 378 changed lines in 7 files, above the ~300 budget (Prettier wrapping and comments; the overrun was accepted by the user on 2026-12-13 instead of a split); no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (done in the test report, with the emulators and the seeded `demo-apartment` household): at 360 px in Romanian, Add chore → "În zile fixe" starts on Weekly with today's weekday, and the toggles wrap with 44 px targets; no weekday blocks Save with its message; Mon + Thu every 2 weeks posts `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH` and the row reads "La 2 săptămâni: luni și joi"; Monthly "Ultima zi" posts `FREQ=MONTHLY;BYMONTHDAY=-1`; the hint shows only for days 29–31; a title-only edit sends no `recurrence`; a `FREQ=MONTHLY;BYDAY=FR,1FR` rule stays read-only; an API 400 on `recurrence` shows under the fixed fields; English texts; the calendar shows both chores on the right days.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new; closes TD-rooms-chores-views-3 (recurrence text only for `elastic`).

## Follow-ups

- chores-fixed-rule-more: yearly and "nth weekday of the month" rules in the form, and text for them in the row, if wanted.
