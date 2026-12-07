---
task: today-room-checkoff
artifact: scope
version: 1
status: confirmed          # draft | confirmed (only after the user confirms)
branch: today-room-checkoff
roadmap_item: today-room-checkoff
---

# Scope: Check off a whole room on Today

## Goal

On Today, a member records a whole room in one step ("the whole kitchen is done"): they pick a room, tick its chores as done or skipped, optionally give the total time, and can undo it all from the snackbar.

## Requirements

Route used (exists, D79): `POST /api/households/:householdId/rooms/:roomId/completions`, body `{ chores: [{ id, status }], minutes? }`.

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Today shows a "Check off a room" button that opens a room check-off dialog | Given the plan loaded (also when it is empty), when the user taps the button, then a dialog opens with a room select |
| R2 | The dialog lists the rooms that have chores, from the chores store loaded fresh at each opening | Given chores in Kitchen and Bathroom, when the dialog opens, then both rooms can be picked; while the chores load it shows loading, a failed load shows one translated error with Retry |
| R3 | For the picked room, every chore is listed, whoever it is assigned to, with its title and due badge | Given a Kitchen with 5 chores, 2 assigned to another member, when Kitchen is picked, then 5 rows show |
| R4 | Due chores (overdue or today) start ticked as Done, the others unticked | Given 2 due and 3 not due chores, when Kitchen is picked, then exactly the 2 due rows are ticked, each set to Done |
| R5 | Each ticked chore has a Done/Skip toggle; unticking removes it from the request | Given A ticked Done, B ticked Skip, C unticked, when saved, then the body is `{ chores: [{ id: A, status: "done" }, { id: B, status: "skipped" }] }` |
| R6 | An optional "Total time (min)" field, integer 0–600, is sent as `minutes` only when filled | Given 45 entered, then the body has `minutes: 45`; empty → no `minutes`; 601 or 2.5 → a translated field error and no request |
| R7 | Save is disabled with nothing ticked and while the request runs (one request at a time) | Given no chore ticked, then Save is disabled; a second tap during the POST sends nothing |
| R8 | After a success the dialog closes, the plan is fetched again, and a snackbar names the room and the counts, plus the chores already recorded today | Given 3 done, 1 skipped, 1 already recorded, then the notice reads "Kitchen: 3 done, 1 skipped, 1 already recorded today" and the plan refreshes; an all-already-recorded 200 shows the same notice with 0 counts |
| R9 | Undo in that snackbar deletes every recorded completion (one `DELETE` each), then refreshes the plan; a 404 counts as undone | Given 4 recorded completions, when Undo is tapped, then 4 DELETEs are sent and the plan reloads; if one fails, the others stay undone and one translated error shows |
| R10 | A failed save keeps the dialog open with the ticks and shows one translated message; API `fields.minutes` shows by the field | Given a 500 or network failure, then the dialog stays open with its state and an error; nothing changes on Today |
| R11 | Texts in Romanian and English; every control at least 44 px and labelled; usable at 360 px | Given RO, then all dialog texts are Romanian; each checkbox and toggle is named after its chore |

## Out of scope

- Partly done or postponed for a room, other days than today (the API allows only `done`/`skipped` today, D79).
- A check-off button on the Room page; grouping Today's plan by room.
- Undo of a single chore from the room notice (Undo takes back the whole room).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Dialog from a Today button, all the room's chores, due ones pre-ticked | rare chores can be ticked (D79); plan order unchanged | loads the chores store on Today | chosen |
| Plan rows grouped by room, a button per group | no extra load | breaks the ranked order (D81); only plan chores | rejected |
| Button on the Room page | chores already loaded | not on Today, unlike the roadmap | rejected (possible follow-up) |
| All chores of the room | "whole kitchen" means all of it; any member may complete any chore | longer list | chosen |
| Only mine and the shared pool | matches the plan | the kitchen is not "done" | rejected |
| Checkbox plus Done/Skip toggle per ticked row | clear what is sent; Done by default | two controls per row | chosen |
| One three-state toggle (Done/Skip/Not now) | one control | wide at 360 px | rejected |
| Snackbar with Undo all (N DELETEs) | same as every Today action (D105) | partial failure to handle | chosen |
| Notice without Undo | smaller | not reversible from Today | rejected |

Sources:

- https://v2.vuetifyjs.com/en/features/accessibility (activator slots, keyboard access)
- https://v15.vuetifyjs.com/en/components/button-groups (`v-btn-toggle` on `v-item-group`)
- https://0.vuetifyjs.com/components/forms/checkbox (checkbox ARIA state)

## Constraints and assumptions

- Vue 3.5, Vuetify 4.3, Pinia 4; no new dependency.
- The rooms and their names come from the chores' `room` copies (DATA-8), so the rooms store is not loaded; the due state comes from the chores list (`due`).
- The plan store owns the writes (as `complete`/`undo`), the refresh and the request counter (D102); the dialog never writes the plan.
- Total minutes split by the API (largest remainder, D79); the web does not compute shares.

## Impact

- Code areas touched: a new `RoomCheckoffDialog.vue` (perhaps a small pure helper for the defaults and the body), `stores/plan.js` (room complete and undo-all), `TodayView.vue` (button, dialog, notice), `today` locale files, tests.
- Blast radius: low: a new path on Today; Done, the ⋮ actions and their Undo are unchanged.
- Increment budget: fits narrowly (estimate about 250–300 production lines, 5–6 files); if planning finds more, Undo all splits off to a follow-up.

## Split and placeholders

None needed.

## Follow-ups

- room-page-checkoff: the same check-off from the Room page (only if wanted).

## Open questions

- None
