---
task: rooms-crud-ui
artifact: dev-log
plan_version: 1
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: rooms-crud-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. HTTP client"

- Commit: `568b3d5` feat(web): add patch and del to the http client
- Changes: `web/src/api/http.js`: `patch(path, body)`, `del(path)`; `api/__tests__/http.spec.js`: T1
- Decisions: none
- Tests: T1: `patch` sends PATCH with a JSON body; `del` sends DELETE without a body to the given path (query kept) and resolves `null` on a 204
- Review focus: none (thin wrappers over `request`)
- Deviation from the plan: none

## Increment 2: plan step "2. Chores store"

- Commit: `a9f4f3e` feat(web): rename and drop a room's chores in the chores store
- Changes: `web/src/stores/chores.js`: `renameRoom(roomId, name)` (copies, JS-8), `dropRoom(roomId)`; both returned
- Decisions: none
- Tests: none of its own; covered through the rooms store by T3 and T4 (plan)
- Review focus: `chore.room?.id` keeps chores without a room untouched
- Deviation from the plan: none

## Increment 3: plan step "3. Rooms store"

- Commit: `754e5c2` feat(web): create, rename and remove rooms in the rooms store
- Changes: `web/src/stores/rooms.js`: module-level `roomsPath()`, `create`, `rename`, `remove`, as in the plan snippet; `stores/__tests__/rooms.spec.js`: `post`/`patch`/`del` mocked, `seed()` helper, T2–T4
- Decisions: `roomsPath` sits outside the store function (it reads no store state of its own)
- Tests: T2 `create` posts `{ type, name, locale }` and appends the answer; T3 `rename` updates the room (appliances kept) and only that room's chores; T4 `remove(…, { cascade: true })` calls `del(".../rooms/a?cascade=true")` and drops the room and its chores
- Review focus: the store changes only after the awaited request, so a rejection leaves it unchanged (R9)
- Deviation from the plan: none

## Increment 4: plan step "8. Translations"

- Commit: `c716237` feat(web): add the room form and delete translations
- Changes: `rooms/en.json`, `rooms/ro.json`: `add`, `actions.*`, `form.*`, `form.error.*`, `delete.*`; `message` and `confirm` have 3 plural forms
- Decisions: the name message repeats the onboarding wording ("between 1 and 60 characters")
- Tests: existing `locales.spec` checks the same keys in ro and en
- Review focus: Romanian wording and plurals (`treabă` / `treburi`, as the existing card counts)
- Deviation from the plan: done before steps 4–7, so that each component commit renders real text in its tests; no change in content

## Increment 5: plan steps "4. RoomFormDialog" and "7. RoomsView"

- Commit: `8328d78` feat(web): add a room from the rooms page
- Changes: `components/RoomFormDialog.vue` (new): create/rename dialog, type select from the en catalog keys, name check, `fields.name`, `pending` guard; `views/RoomsView.vue`: "Add room" button when `rooms.state === 'loaded'`, dialog, `router.push` on `saved`; `RoomsView.spec.js`: mount with `attachTo`, mock extended, T5–T8
- Decisions: critique suggestion taken: picking a type replaces the name only when it is empty or still the previous type's title (`pickType`), so a typed name is kept; the reset watcher also clears `type`
- Tests: T5 with no rooms "Add room" shows and picking `bathroom` fills "Bathroom"; T6 Save sends `{ type: "bathroom", name: "Baie", locale: "en" }` from "  Baie  " and the route becomes `/rooms/n1`; T7 a blank name shows `form.error.name` and `post` is not called; T8 a 409 shows `form.error.save`, rooms unchanged, route unchanged
- Review focus: `submit()` error mapping (`fields.name` vs everything else); Save `:disabled` until a type is picked in create mode
- Deviation from the plan: steps 4 and 7 in one commit, because the dialog is tested through RoomsView (T5–T8). T8 checks the text in `document.body`, not `[role="alert"]`: Vuetify's field messages also use `role="alert"`. T6 waits (`vi.waitFor`) for the lazy room route. Size: the dialog is 146 lines against about 100 planned, which takes the task over budget (see Size, accepted by the user)

## Increment 6: plan step "6. RoomView" (rename)

- Commit: `f8e8a14` feat(web): rename a room from its page
- Changes: `views/RoomView.vue`: Rename button in the `v-else` branch, `RoomFormDialog` under `<template v-if="room">` outside the state branches; `RoomView.spec.js`: mount with `attachTo`, mock extended, T9–T10
- Decisions: none
- Tests: T9 rename to "Living": `patch` body, `h1` "Living", chores store `room.name` "Living"; T10 a 400 with `fields.name` shows the translated message in the field, not the API text, title unchanged
- Review focus: the dialogs live outside the loading/failed/notFound branches (R7)
- Deviation from the plan: step 6 split into two commits (rename, then delete with step 5)

## Increment 7: plan steps "5. RoomDeleteDialog" and "6. RoomView" (delete, `leaving`)

- Commit: `6a7619d` feat(web): delete a room and its chores from its page
- Changes: `components/RoomDeleteDialog.vue` (new): count from `chores.byRoom`, plural title/text/confirm, Cancel first with focus in `after-enter`, `confirm()` as in the plan; `views/RoomView.vue`: Delete button, `deleteOpen`, `leaving` in `loading` and `notFound`, `room` computed moved above `loading`; `RoomView.spec.js`: T11–T12
- Decisions: the focus handler is `cancelButton.value?.$el.focus()` (named template ref); the dialog clears `errorKey` on each opening
- Tests: T11 one chore: confirm reads "Delete room and 1 chore", `del` with `?cascade=true`, route `/rooms`, room gone, and a `MutationObserver` on the page records every `h1` text: never the not-found title; T12 page shows 0 chores, `del` rejects 409, the reload returns 1: `del` called exactly once without cascade, dialog still open (`modelValue` true) with "Delete room and 1 chore", room still in the store, route unchanged
- Review focus: `confirm()` after unmount (the store drop unmounts the dialog via `v-if="room"`; navigation uses the captured router); `emit("deleting", false)` on every failure; `cascade` comes from the count the user saw
- Deviation from the plan: size only: the dialog is 103 lines against about 80 planned (see Size, accepted by the user)

## Increment 8: review F1 (unmount after each test)

- Commit: `bac5c3b` test(web): unmount the room views after each test
- Changes: `RoomView.spec.js`, `RoomsView.spec.js`: `enableAutoUnmount(afterEach)` after the existing `innerHTML` cleanup
- Decisions: the `innerHTML` cleanup stays (it also removes Vuetify's overlay container)
- Tests: no new test; both specs pass, 15 tests, no Vue warnings
- Review focus: none
- Deviation from the plan: none (fix round, requested by the user)

## Increment 9: review F2 (focus in the add room dialog)

- Commit: `f5968f3` fix(web): focus the room type first in the add room dialog
- Changes: `components/RoomFormDialog.vue`: `:autofocus="!!room"` on the name field, with a comment; in create mode `VDialog` focuses its first field, the type select
- Decisions: no unit test: jsdom runs no dialog transition, so the focus is a manual check (as R6)
- Tests: existing T5–T10 pass unchanged
- Review focus: none
- Deviation from the plan: none (fix round, requested by the user)

## Size

Production code: 378 added lines (379 after round 2) in 7 files (333 code, 25 blank, 20 comment), plus 42 translation lines in 2 files (9 files in all, as the plan counted them), against the plan's ~270 and the budget's ~300. The extra is formatting: Prettier puts one attribute per line in the dialog templates (RoomFormDialog 147 after round 2, RoomDeleteDialog 103 lines) and splits the store return objects. No extra scope. The user accepted the overrun. All components stay under 200 lines (VUE-1); RoomView is 122 lines.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 94 passed, 0 failed (18 files) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built (existing chunk-size warning only) |

The API is unchanged; its suite was not rerun (plan).

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`, start); sign in and finish onboarding so the household has rooms.
- Manual checks from the plan: Cancel has the focus when the delete dialog opens (jsdom runs no transition); both dialogs at 360 px.
- Review F2: the add room dialog opens with the focus on the room type; the rename dialog on the name.
- Critique suggestion: after a delete, check that no scrim or scroll lock stays on `/rooms`.
- Rename in Romanian and English, add a room of each language, and delete a room with and without chores.
