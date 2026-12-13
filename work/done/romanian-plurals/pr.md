---
task: romanian-plurals
artifact: pr
branch: romanian-plurals
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/66
---

# feat(web): add the Romanian CLDR plural form with "de"

## Summary

Romanian counts now read correctly wherever the web app pluralizes: "20 de aparate", "20 de întârziate", "Cele 25 de treburi…", while "3 aparate" and "101 aparate" stay as they are. The form comes from `Intl.PluralRules("ro")` (CLDR one / few / other), the same source as the API digest. English is unchanged. Closes TD-rooms-chores-views-F2 and TD-ui-ux-polish-F3.

## Changes

- `web/src/i18n/index.js`: a private `romanianPluralRule` registered as `pluralRules: { ro: … }` in `createI18n`. Convention by number of forms: 4 = zero | one | few | other, 3 = one | few | other; any other count keeps vue-i18n's default rule.
- `web/src/i18n/locales/rooms/ro.json`: `card.appliances`, `card.chores`, `appliances.delete.message` / `.confirm`, `delete.message` / `.confirm` go from 3 to 4 forms, and `card.overdue` from 2 to 3 forms; the new "other" form has "de".
- `web/src/i18n/locales/onboarding/ro.json`: `rooms` goes from 3 to 4 forms.
- Tests: `web/src/i18n/__tests__/index.spec.js` (Romanian forms for 1–120, the zero form, unchanged English texts); `web/src/views/__tests__/RoomsView.spec.js` (`mountView(locale)`; the Rooms card in Romanian with 20 appliances and 20 overdue chores).
- About 25 changed lines of production code in 3 files; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (app in Romanian, emulators seeded):

- A room with 20 or more chores (or appliances, or overdue chores) shows "22 de treburi", "21 de întârziate" on the Rooms card; small counts stay "8 treburi", "2 întârziate".
- The room delete dialog reads "Cele 22 de treburi ale ei vor fi șterse și ele." and "Șterge camera și 22 de treburi"; the appliance dialog with 2 chores reads "Cele 2 treburi…" without "de".
- The onboarding templates show "4 camere", "7 camere", "11 camere".
- Switching to EN shows the same English texts as before ("no appliances · 22 chores", "21 overdue").

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added. Closes TD-rooms-chores-views-F2 and TD-ui-ux-polish-F3.

## Follow-ups

- None
