---
task: today-notice-household-check
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: today-notice-household-check

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `TodayNotice`: report only for the household of the tap"

- Commit: `043478e` fix(today): report snackbar alerts only for the household of the tap
- Changes: `web/src/components/TodayNotice.vue`: new `report(householdId, message)` helper; `onUndo` and `onAddPhoto` capture `household.currentId` at tap; the upload goes to the captured ID; the Undo error, "Photo added" and the photo error go through `report`; header and `onAddPhoto` comments updated
- Decisions: in `onUndo` the capture is the first line, before `emit("message", null)`; in `onAddPhoto` it follows the `completion` read and precedes `pickImage()`, which stays before any await
- Tests: none in this commit (plan step 3); existing tests pass
- Review focus: every emit after an await goes through `report`; the immediate `emit("message", null)` calls stay direct. After a switch during Undo, `plan.undo`'s `refresh()` loads the new household's plan: harmless, it is the plan now shown (critique suggestion)
- Deviation from the plan: none

## Increment 2: plan step "2. `TodayView`: close the snackbar on a household change"

- Commit: `447279a` fix(today): close the snackbar when the current household changes
- Changes: `web/src/views/TodayView.vue`: the `currentId` watch also sets `snackbar.value = false`; its comment names the snackbar and `TodayNotice`
- Decisions: none (`done` kept, as planned)
- Tests: none in this commit (plan step 3); existing tests pass
- Review focus: `TodayNotice` stays mounted when the snackbar closes (key on the inner `v-snackbar`), so a late `report` still runs and skips the alert
- Deviation from the plan: none

## Increment 3: plan step "3. Tests"

- Commit: `efc1320` test(today): cover the snackbar after a household change
- Changes: `web/src/views/__tests__/TodayView.spec.js`: four new tests
- Decisions: T2 asserts the upload with `("h1", expect.anything(), FILE)`, as the critique suggested; T4 waits with `vi.waitFor` on `.v-overlay--active [data-testid="undo"]` both for the open and the closed state
- Tests: T1 "shows no Undo error when the household changed during the request…" (a DELETE 403 that drops `h1`: currentId `h2`, no message); T2 "uploads to the household of the tap and says nothing when the household changed while the picker was open (R3)" (deferred pick, switch to `h2`, upload to `h1`, no message); T3 "shows no upload error when the household changed during the upload…" (upload 403 drops `h1`, no message); T4 "closes the open snackbar when the current household changes"; T5 existing Undo and photo tests unchanged and passing
- Review focus: T1/T3 reproduce the real order (the store changes inside the request, before the throw), as the F3 Done test does
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 263 passed, 0 failed; web 523 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Needs two households for the signed-in member. Switch case: record Done, tap Add photo, switch household while the picker is open, pick an image: no "Photo added" on the new household, the photo is on the first household's completion. Snackbar case: record Done, switch household within 8 s: the snackbar closes.
- Removal case: record Done in a household, have the owner remove the member (second browser), then tap Undo or Add photo: the app leaves the household and no Undo or photo error shows on the next household's Today.
