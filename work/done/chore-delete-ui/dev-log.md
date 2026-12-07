---
task: chore-delete-ui
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chore-delete-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Store: `remove(id)`"

- Commit: `0092f02` feat(chores): add remove to the chores store
- Changes: `web/src/stores/chores.js`: `remove(id)` after `update`, `del` imported, `remove` returned; `web/src/stores/__tests__/chores.spec.js`: `del` in the mock, T1, T2
- Decisions: none; the code is the plan's snippet
- Tests: T1 (204: DELETE path, c1 dropped, room a 2 → 1; then 404: c2 dropped, 1 → 0); T2 (500: rejects with the ApiError, chores and count unchanged)
- Review focus: the room is read before the request and the count drops only for a chore the store knew, so a second delete of the same ID cannot count twice
- Deviation from the plan: none

## Increment 2: plan step "2. `ChoreDeleteDialog.vue`" and the delete texts of step 5

- Commit: `2b034b2` feat(chores): add the chore delete dialog and its texts
- Changes: `web/src/components/ChoreDeleteDialog.vue`: new, the structure of `ApplianceDeleteDialog` without count, cascade or 409; `web/src/i18n/locales/rooms/{en,ro}.json`: `chore.actionsLabel` and `chore.delete.*`
- Decisions: the texts are committed with the dialog that uses them; `editLabel` is removed in increment 3, with its last user
- Tests: none new here (the dialog has no user yet); the existing 125 pass, including the locale key parity
- Review focus: the `pending` guard and the `catch` without a binding: every rejection from `remove` is a non-404 failure (R5)
- Deviation from the plan: step 5 is split between increments 2 and 3, so each commit passes lint and tests; no impact on the result. The dialog is 85 lines (plan: about 70), after Prettier wrapped the title

## Increment 3: plan steps "3. `ChoreRow.vue`", "4. `RoomChores.vue`", the rest of step 5 and "6. Tests"

- Commit: `7f24406` feat(chores): delete a chore from its row menu
- Changes: `web/src/components/ChoreRow.vue`: the Edit button becomes a ⋮ `v-menu` (44 × 44 activator, `aria-label` "Actions for {title}", glyph `aria-hidden`) with Edit and Delete items; emits `edit` and `delete`; `web/src/components/RoomChores.vue`: `deleteOpen`, `toDelete`, `openDelete`, the dialog mounted next to `ChoreFormDialog`, comment updated; `web/src/i18n/locales/rooms/{en,ro}.json`: `chore.editLabel` removed; `web/src/views/__tests__/RoomView.spec.js`: `openMenu` helper, the four edit clicks go through the menu, T3–T6
- Decisions: the row and the section are one commit, because the row's menu breaks the edit tests until they open it; T4–T6 share `mountWithThree` and `confirmDelete` in a nested `describe("delete")`; T4 finds Cancel by its text, since the button has no test ID (as in the model dialog)
- Tests: T3 (the label "Actions for Defrost it all" and the two items); T4 (title and history text, Cancel sends nothing, confirm sends one DELETE to `/households/h1/chores/c1`, 2 rows left, count 3 → 2, `get` called 3 times, with a comment naming the three load requests: rooms, chores, household); T5 (404: dialog closed, row gone, count 2, no error text); T6 (500: dialog open with `en.rooms.chore.delete.error`, 3 rows, store and count unchanged); the four edit tests now open the menu first
- Review focus: `openMenu` relies on `inBody` taking the first match, so every test uses the first row; the dialog stays mounted outside the list's `v-if`, so deleting the last chore still closes it cleanly
- Deviation from the plan: none beyond the commit grouping above

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 129 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; only the existing chunk-size warning |

The API is unchanged, so its tests were not run again (rule 8).

## Notes for testing

- Start the emulators, the API and the web app (`start` in `AGENTS.md`), sign in and open `http://localhost:5173/rooms/:roomId` for a room with at least two chores.
- Manual checks 1–4 of the plan apply. In check 2, also note where the focus lands after a confirmed delete: the ⋮ button goes with its row, so the dialog cannot give the focus back to it and it probably falls to `<body>`. Moving it is not in scope; if it is lost, record it in the test report so task-doc-updates can add it to `KNOWN_ISSUES`.
- The focus on Cancel when the dialog opens is checked only by hand: jsdom does not fire `after-enter`.
- A 404 can be produced by deleting the same chore in a second tab first; the row then goes with no error.
