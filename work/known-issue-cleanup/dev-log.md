---
task: known-issue-cleanup
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: known-issue-cleanup

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Room card name"

- Commit: `f2bae62` fix(rooms): cut a long room name with an ellipsis on its card
- Changes: `web/src/views/RoomsView.vue`: the card title's `v-icon` gets `flex-shrink-0`; the name is a `text-truncate` span with `:title="room.name"`
- Decisions: none
- Tests: T1 (`RoomsView.spec.js`): a 60-character name; the span has `text-truncate`, `title` and text equal to the name; the kitchen icon is still in the title
- Review focus: the span relies on `overflow: hidden` from `text-truncate` to shrink inside the `d-flex` title (no `min-width: 0`), as the plan says
- Deviation from the plan: the span's test ID is `room-card-name`, not `room-name`: `RoomFormDialog.vue` already uses `room-name` for its field, and the Rooms tests select `[data-testid="room-name"] input` in the body. No impact on behaviour

## Increment 2: plan step "2. Appliance chip name"

- Commit: `8204b7d` fix(rooms): cut a long appliance name with an ellipsis on its chip
- Changes: `web/src/views/RoomView.vue`: the chip gets `:title="label(appliance)"` and its text is a `text-truncate` span; `.appliance-chip` gets `max-width: 100%`; new rule `.appliance-chip :deep(.v-chip__content) { min-width: 0; }`
- Decisions: none
- Tests: T2 (`RoomView.spec.js`): a 60-character oven name; the chip's `title` is the name, its `span.text-truncate` holds it; a click on the chip shows Rename and Delete
- Review focus: the `:deep` selector depends on Vuetify's `.v-chip__content` class
- Deviation from the plan: none; the 360 px check (M2) passed without the plan's `overflow: hidden` fallback

## Increment 3: plan step "3. Away section reset"

- Commit: `9a6d650` fix(away): hide an earlier result when a new save stops at a field error
- Changes: `web/src/components/AwayPeriodSettings.vue`: `save()` sets `saved = false` and `failure = null` after the `pending` guard, before `checkRange`
- Decisions: none
- Tests: T3 (`AwayPeriodSettings.spec.js`): save (Saved shows), 91-day range and Save: `tooLong` shows, `away-saved` gone, one PATCH; a 500 shows `away-failure`, a 91-day range and Save hide it, two PATCHes in all. Fails without the fix (checked)
- Review focus: `send()` keeps its own resets, so Clear is unchanged
- Deviation from the plan: none

## Increment 4: plan step "4. Focus after a cancelled delete"

- Commit: `64ffc30` fix(chores): return the focus to the row menu after a cancelled delete
- Changes: `web/src/components/RoomChores.vue`: `openerId` set in `openDelete`; a `watch(deleteOpen)` that, on close, waits `nextTick` and calls `rows.get(openerId)?.focusMenu()`; `watch` imported
- Decisions: none
- Tests: T4 and T5 in one test (`RoomView.spec.js`, as the plan allows): three chores, Delete from the second ⋮, Cancel: the focus is on that ⋮; blur, reopen, Escape on `window`: the dialog closes and the focus is on that ⋮; no DELETE. Fails without the fix (checked). T6: the two focus-after-delete tests pass unchanged
- Review focus: order on a confirmed delete: `ChoreDeleteDialog` calls `chores.remove` before `close()`, so after `nextTick` the opener's row is no longer in `rows` and the watcher does nothing; `focusAfterDelete` moves the focus
- Deviation from the plan: none

## Increment 5: plan step "5. Update snackbar Later"

- Commit: `4b6a8e2` feat(pwa): let the update snackbar close without a reload
- Changes: `web/src/components/UpdateSnackbar.vue`: a Later button (`min-height="44"`, `data-testid="update-later"`) before Reload sets `needRefresh = false`; the template comment now names Later; `install/{en,ro}.json`: `install.update.later` ("Later", "Mai târziu")
- Decisions: none
- Tests: T7 (`UpdateSnackbar.spec.js`): the Later text, a click sets the mocked `needRefresh` ref to `false`, `updateServiceWorker` not called
- Review focus: none
- Deviation from the plan: none

## Increment 6: plan step "6. Worker denylist"

- Commit: `3da03c0` fix(pwa): keep Firebase Hosting's reserved paths out of the navigation fallback
- Changes: `web/vite.config.js`: `navigateFallbackDenylist: [/^\/api\//, /^\/__\//]`, comment extended
- Decisions: none
- Tests: none (M1): after the build, `dist/sw.js` has `denylist:[/^\/api\//,/^\/__\//]`; the regex matches `/__/auth/handler`, not `/rooms` (checked with node)
- Review focus: none
- Deviation from the plan: none

## Increment 7: plan step "7. Empty onboarding"

- Commit: `77a8460` feat(onboarding): show an empty state with an invite hint without templates
- Changes: `web/src/views/OnboardingView.vue`: a `v-else-if="templates.length === 0"` branch with `BaseState type="empty"` and the `onboarding-invite-hint` paragraph; `onboarding/{en,ro}.json`: `onboarding.empty`, `onboarding.emptyHint`, the plan's texts
- Decisions: none
- Tests: T8 (`OnboardingView.spec.js`): `GET /catalog/templates` answers `[]`; in English and in Romanian the status text and the hint match the files; no `template-*` card and no `household-name` field. `mountView` takes `templates` and `locale` options
- Review focus: none
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 263 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 519 passed, 0 failed (62 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; M1 checked |
| M2, M3 (Playwright, emulators) | pass |

## Notes for testing

- Production code: 11 files, +58/−9 lines (7 code files, 4 i18n files), as the plan estimated.
- M2 and M3 were run in headless Chromium against the emulators and the dev server, with a throwaway Playwright script (not committed), on a Studio household:
  - M2 (R1, R2), 360 px: a room and its appliance renamed to 60 characters. Card name span: `scrollWidth` 580 > `clientWidth` 251, icon 33 px wide; chip span: 369 > 286, `text-overflow: ellipsis`, chip right edge 344 px, icon 18 px; page `scrollWidth` 360 (no horizontal scroll); a tap on the chip opens Rename/Delete.
  - M3 (R4), keyboard: focus the second ⋮, Enter, Delete (Enter), the dialog focuses Cancel; Enter on Cancel, and again Escape: after the close the active element is that ⋮ both times.
- A tester repeating M3 by hand should look for the visible focus ring, which the script did not check.
- R7 shows only on a deployed Hosting site with a registered worker (`/__/auth/handler` reaches Hosting, not `index.html`); M1 checks the generated worker instead.
- R8: an empty catalog needs the Firestore emulator without `seed:catalog`.
