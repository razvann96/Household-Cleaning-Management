---
task: chore-form-more-options
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chore-form-more-options

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `days.js`"

- Commit: `6cc8b2f` feat(web): add day key helpers in the household zone
- Changes: `web/src/days.js`: `todayIn(timeZone, now)`, `addDays`, `isDay`, same behaviour as `api/src/dates.js` and `api/src/validation/chores.js`; `web/src/__tests__/choreForm.spec.js`: T5
- Decisions: `todayIn` builds a new `Intl.DateTimeFormat` per call (no cache as in the API): it runs once per dialog opening
- Tests: T5: Kiritimati's day at 12:00 UTC is the next day; `addDays` turns the year
- Review focus: `isDay` round trip refuses `2026-02-30`
- Deviation from the plan: none

## Increment 2: plan step "2. `applianceLabel.js` and `RoomView.vue`"

- Commit: `150803a` refactor(web): share the appliance label with the chore form
- Changes: `web/src/applianceLabel.js`: the function moved, signature `(appliance, { t, te })`; `web/src/views/RoomView.vue`: local `label` wrapper at the three call sites
- Decisions: none
- Tests: none new; the existing RoomView appliance tests cover the labels
- Review focus: behaviour unchanged
- Deviation from the plan: none

## Increment 3: plan step "3. `choreForm.js`"

- Commit: `4f34d21` feat(web): check and send the chore's more options fields
- Changes: `web/src/choreForm.js`: `NOTIFY`, `MAX_DAYS_AHEAD`, `MORE_FIELDS`; `ERROR` built from the field list; five fields in `toForm`; checks with an optional context `{ applianceTypes, today }`; nine-field body plus optional `dueOn`; diff against `toForm(chore)`; field errors for `MORE_FIELDS`; `web/src/__tests__/choreForm.spec.js`: T1–T4; `web/src/views/__tests__/RoomView.spec.js`: the add test asserts nine fields
- Decisions: the dueOn check runs only when `today` is given (`today && form.dueOn && …`, critique suggestion 1), so existing two-argument calls keep working (TEST-7)
- Tests: T1 due day before today, past +730, `2026-02-30` refused; +730 and `""`/`null` accepted; unknown appliance and effort 4 refused. T2 exactly nine fields with defaults, `dueOn` only when picked (changed with R7). T3 importance-only, appliance → null, picked day on a fixed chore (existing "no change" assertions kept). T4 `dueOn` and `applianceType` mapped
- Review focus: `choreChanges` compares against normalised stored values, so chores without the new fields give no spurious change
- Deviation from the plan: the RoomView "five fields" test changes in this commit, not with T6, so every commit stays green (GIT-3)

## Increment 4: plan step "6. Locale files"

- Commit: `5642229` feat(web): add the chore form's more options texts
- Changes: `web/src/i18n/locales/rooms/en.json`, `ro.json`: the keys of step 6, same in both
- Decisions: hint texts say what an empty field does ("Empty: due today.", "Empty keeps the next due day: {date}.", "Empty keeps it not scheduled.")
- Tests: `locales.spec.js` (same keys)
- Review focus: Romanian wording
- Deviation from the plan: done before steps 4–5, which use the keys

## Increment 5: plan step "4. `ChoreMoreOptions.vue`"

- Commit: `1dae3da` feat(web): add the chore form's more options section
- Changes: `web/src/components/ChoreMoreOptions.vue`: expansion panel with two toggles (in `v-input` for messages), notify and appliance selects, native date field with min/max and hint
- Decisions: the appliance items are built here (with `te`), from the room's `appliances` prop, instead of in the dialog (critique suggestions 2 and 3: keeps the dialog short); toggle buttons bind `:value="level"` (numbers, as the checks and the diff expect); a chore without `nextDueAt` (missing or null) shows `dueNone`
- Tests: in increment 6
- Review focus: `defineModel` per field (no prop mutation); `flex-wrap h-auto` on the toggles for 360 px
- Deviation from the plan: appliance items moved from the dialog to the section (props `appliances` instead of items)

## Increment 6: plan step "5. `ChoreFormDialog.vue`"

- Commit: `ad00fa0` feat(web): show more options in the chore dialog
- Changes: `web/src/components/ChoreFormDialog.vue`: `more` and `today` reset at each opening, section bindings, `checkForm` context; `web/src/views/__tests__/RoomView.spec.js`: T6–T10, helpers, `fixToday()` with fake `Date`
- Decisions: "open on error" is a `watch(errors)` that expands the section when an error names a `MORE_FIELDS` field; it covers local and API errors without touching `submit`
- Tests: T6 add: collapsed, then medium/normal/digest/None selected, items None, Fridge, Old oven, nine-field POST. T7 edit: stored values and hint "Dec 1, 2026"; importance-only PATCH; re-open collapsed; picked day PATCHes `{ dueOn }` and the row's badge goes Overdue → Upcoming (critique suggestion 5). T8 oven + due day in the POST; the answer carries `appliance: { type: "oven", name: "Old oven" }`, and the oven's delete dialog says 1 chore (suggestion 4). T9 past day: section re-collapsed by the user opens again with the message, no POST. T10 fixed chore PATCH 400 `dueOn`: section opens with the translated message
- Review focus: T9 and T10 collapse the section before saving, so they fail without the watch (checked once by disabling it)
- Deviation from the plan: the production diff is 385 changed lines in 8 files (333 without the locale files), over the ~300 budget; the section is 151 lines, prettier writing one prop per line. The user accepted this budget overrun. Separately, the dialog is 213 lines, over VUE-1's ~200, though only bindings, the reset, the check context and the watch were added (critique suggestion 3 not met); getting under 200 needs a split of the dialog (for example the repeat block), left to the code review

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 136 passed, 0 failed (19 files) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; Vite's chunk size warning only |

## Notes for testing

- Start the API and web app with the emulators (`start` in `AGENTS.md`); use a room with appliances.
- Manual checks from the plan: at 360 px in Romanian the toggles fit and are ≥ 44 px; the section header opens with Enter and Space, and Enter in the title field still saves; the native date picker limits days to today–730; an overdue chore saves a title change without a due day.
- The due day's min and max come from the household's zone, not the browser's.
