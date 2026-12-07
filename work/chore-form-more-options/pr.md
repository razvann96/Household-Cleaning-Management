---
task: chore-form-more-options
artifact: pr
branch: chore-form-more-options
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/28
---

# feat(chores): more options in the chore form

## Summary

The chore dialog gets a collapsible "More options" section where a member sets a chore's effort, importance, notification level, appliance and first (or next) due day, when adding and when editing a chore. The form checks these fields like the API before sending; a new chore's POST carries them all, and an edit's PATCH only the changed ones. A picked due day reschedules the chore (D71); an empty one keeps its schedule, so an overdue chore never blocks a save. The change is web only; the API already accepted the fields.

## Changes

- `web/src/components/ChoreMoreOptions.vue` (new): an expansion panel, collapsed at every opening, with two 3-button toggles (effort light/medium/heavy, importance low/normal/high, each with a visible caption linked by `aria-labelledby`), a notify select (never, daily digest, push), an appliance select (None and the room's appliances by name) and a native date field limited to today–730 days ahead in the household's time zone; on edit a hint shows the current next due day, or "not scheduled".
- `web/src/choreForm.js`: the five fields in the form (defaults medium, normal, daily digest, None, empty day), checks like `api/src/validation/chores.js`, the nine-field POST body plus `dueOn` only when picked, the PATCH diff against the normalised stored values (`applianceType: null` removes the link) and the API's 400 field errors; exports `LEVELS`, `NOTIFY`, `MORE_FIELDS`.
- `web/src/components/ChoreFormDialog.vue`: resets the section and today at each opening, passes the room's appliance types and today to the checks, and opens the section when an error (local or from the API) names one of its fields.
- `web/src/components/ChoreRepeatFields.vue` (new): the repeat toggle, the "every days" field and the fixed chore's text, moved out of the dialog unchanged (VUE-1: the dialog is 184 lines).
- `web/src/days.js` (new): `todayIn`, `addDays`, `isDay` on day keys in a given zone, mirroring `api/src/dates.js`.
- `web/src/applianceLabel.js` (new): the appliance label moved out of `RoomView.vue`, so the select shows the same names as the room page.
- `web/src/i18n/locales/rooms/{ro,en}.json`: labels, options, hints and error texts.
- Tests: `__tests__/choreForm.spec.js` (T1–T5), `views/__tests__/RoomView.spec.js` (T6–T10); the "exactly five fields" POST test now expects nine (R7).
- Budget: 480 changed production lines in 9 files (428 without the locale files), over the ~300-line budget; the user accepted the overrun. No new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators, `seed:catalog` and `seed`, API and web dev server, signed in, a room with appliances):

- Add chore, open "More options": collapsed at opening; Medium, Normal, Daily digest and None selected; the date field allows today to today + 730 days (household zone).
- Pick an appliance and save without a due day: one POST with exactly nine fields, due today; the appliance's delete confirmation counts the new chore.
- Edit an overdue chore and change only the title: the hint shows its current due day; the PATCH has only the title and the save is not blocked.
- Edit a chore and change only the importance: the PATCH is `{ importance }`; re-opening shows the section collapsed again.
- Pick a due day on an overdue chore: the PATCH is `{ dueOn }` and the row's badge changes; on a fixed chore the next due day becomes the first rule day on or after it.
- A due day before today (typed), with the section collapsed: the message shows by the field, the section opens and no request is sent.
- An appliance deleted meanwhile: the API's 400 on `applianceType` shows by the Appliance field in the opened section.
- Keyboard: Enter and Space on the section header open and close it without submitting; Enter in the title field still saves.
- At 360 px, in Romanian and English: the toggles are 44 px high with no horizontal scroll.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new.
- Known issue (test report): at 360 px in Romanian the Importance toggle wraps its third button ("Mare") to a second row; usable and 44 px, but uneven.

## Follow-ups

- chore-form-action: an Action select (None and the catalog actions) in More options; a new chore has no action until then, an edit keeps the stored one.
