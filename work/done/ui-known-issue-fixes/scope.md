---
task: ui-known-issue-fixes
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: ui-known-issue-fixes
roadmap_item: new
---

# Scope: UI known-issue fixes (away day, Rooms highlight, focus after delete)

## Goal

Close three open known issues in the web app: a member can save a one-day away period with one click, the Rooms navigation item stays marked on a Room page, and keyboard focus lands on a sensible control after a chore is deleted.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Settings › Away: a single picked date saves as a one-day period (`from` = `to`) (KI-vacation-mode-ui-2) | Given one clicked day D, when the member presses Save, then `PATCH /api/me` is sent with `away: { from: D, to: D }` and "Saved." shows. |
| R2 | An empty Away field still refuses Save with the existing "Pick the first and the last day." error | Given no picked date, when Save is pressed, then no request is sent and the error shows under the field. |
| R3 | The Away field shows a hint in Romanian and English: one click for a single day, two clicks for a range | Given the Away section, when it renders in either language, then the translated hint is visible under the field. |
| R4 | On `/rooms/:roomId`, the Rooms item of the sidebar and of the bottom navigation is shown as current (primary colour, bold, `aria-current`) (KI-rooms-chores-views-1) | Given a Room page, when the navigation renders on desktop or phone, then the Rooms item, and only it, is marked current. |
| R5 | After a confirmed chore delete on the Room page, focus moves to the ⋮ button of the next chore, else of the previous one, else to Add chore (KI-chore-delete-ui-1) | Given a delete of a middle, the last, and the only chore, when it succeeds, then the focus is on the next row's ⋮, the previous row's ⋮, and Add chore, respectively. |
| R6 | A cancelled or failed delete keeps today's focus behaviour (the dialog returns focus to the ⋮ that opened it, or stays open with the error) | Given Cancel or an API error, when the dialog closes or shows the error, then no focus move from R5 happens. |

## Out of scope

- Vuetify's own range-picker behaviour: a second click on the same day empties the range.
- KI-members-manage-ui-1: already closed by `removed-member-redirect` (gender-neutral texts, checked in `web/src/i18n/locales/members/ro.json`).
- A live-region announcement of the delete; focus on the All chores page (it has no delete action).
- Any API change: the API already accepts `from` = `to` (`api/src/validation/users.js`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| R1: one picked date = one-day period, plus a hint | matches the field's "D - D"; no new component | new i18n text | chosen (user) |
| R1: one-day fix without a hint | smallest | the one-click behaviour stays undiscovered | rejected |
| R1: replace the range picker with two date fields | explicit | more UI and code, against the existing design | rejected |
| R5: next ⋮, else previous ⋮, else Add chore | common practice (ARIA APG, Lightning, Arizona) | needs row refs | chosen (user) |
| R5: always Add chore / the Chores heading | simplest | loses the place in the list | rejected |
| R4: route nesting vs. an explicit active check per item | — | — | left to planning |

Sources:

- https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface
- https://adrianroselli.com/2023/08/where-to-put-focus-when-deleting-a-thing.html
- https://lightningdesignsystem.com/accessibility/guidelines/global-focus
- https://accessibility.arizona.edu/web-apps/focus-management
- https://www.mintlify.com/vuetifyjs/vuetify/components/date-input

## Constraints and assumptions

- Vue 3.5, Vue Router 5, Vuetify 4.3 (`v-date-input` with `multiple="range"`); no new dependency.
- Texts in Romanian (default) and English; existing standards in `docs/standards/`.
- The Room page is the only place with a chore delete (`RoomChores.vue`).

## Impact

- Code areas touched: `web/src/awayPeriod.js`, `AwayPeriodSettings.vue`, `i18n/locales/away/*.json`, `AppNavigation.vue`, `RoomChores.vue`, `ChoreRow.vue`, `ChoreDeleteDialog.vue`, and their tests.
- Blast radius: low; web only, three independent small changes.
- Increment budget: fits (about 60–100 production lines, under 10 files).

## Split and placeholders

None.

## Follow-ups

- None

## Open questions

- None
