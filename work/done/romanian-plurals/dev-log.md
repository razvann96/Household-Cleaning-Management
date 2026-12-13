---
task: romanian-plurals
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: romanian-plurals

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan steps "1. The Romanian plural rule", "2. Romanian messages", "3. Tests"

- Commit: `6c1dd7f` feat(web): add the Romanian CLDR plural form with "de"
- Changes:
  - `web/src/i18n/index.js`: module-level `ROMANIAN_PLURAL`, `ROMANIAN_FORMS` and private `romanianPluralRule`; `pluralRules: { ro: romanianPluralRule }` in `createI18n`
  - `web/src/i18n/locales/rooms/ro.json`: 6 messages from 3 to 4 forms, `card.overdue` from 2 to 3 forms, each new last form with "de"
  - `web/src/i18n/locales/onboarding/ro.json`: `rooms` from 3 to 4 forms
  - `web/src/i18n/__tests__/index.spec.js`: new `describe("Romanian plurals")` with T1–T3
  - `web/src/views/__tests__/RoomsView.spec.js`: `mountView(locale = "en")`; T4
- Decisions: zero test written as `choicesLength === 4 && count === 0` (critique suggestion 1); T4 fixtures built with `Array.from` (suggestion 2).
- Tests:
  - T1 (`it.each`): `rooms.card.appliances` in `ro` for 1, 2, 19, 20, 100, 101, 119, 120 gives one / few / other with "de" only for 20, 100, 120
  - T2: 4-form message for 0 gives the zero form; 3-form `rooms.card.overdue` for 1, 2, 20 gives one / few / "20 de întârziate"
  - T3: `en` texts of `rooms.card.appliances` and `rooms.delete.confirm` for 0, 1, 2, 20 equal today's texts
  - T4: Rooms page in `ro`, one room with 20 appliances and 20 overdue chores: "20 de aparate", "20 de treburi", "20 de întârziate"
- Review focus: `romanianPluralRule` in `index.js`: the form-count convention (4 = zero | one | few | other, 3 = one | few | other, other counts fall back to `defaultRule`); 101–119 must stay "few".
- Deviation from the plan: steps 1–3 are one commit instead of one per step. The rule alone would read the existing 3-form messages (zero | one | plural) as one | few | other and show "0 aparate" for 0; the messages alone would be wrong under the default rule. Impact: none on content; the review reads one commit.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 257 passed, 0 failed; web 445 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

## Notes for testing

- Switch the app to Romanian. A room with 20 or more appliances (or chores, or overdue chores) shows "20 de aparate" / "20 de treburi" / "20 de întârziate" on the Rooms card; the room and appliance delete dialogs show "Cele 20 de treburi…" and "Șterge camera și 20 de treburi". The onboarding templates show "N camere" (templates have fewer than 20 rooms, so no "de" there).
- English texts are unchanged.
