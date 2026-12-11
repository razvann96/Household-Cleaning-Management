---
task: removed-member-redirect
artifact: dev-log
plan_version: 1
round: 3                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: removed-member-redirect

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. The error hook in `http.js`"

- Commit: `95508b8` feat(removed-member-redirect): add an error-listener hook to the API client
- Changes: `web/src/api/http.js`: module-level listener `Set`, exported `onApiError(listener)` returning the unsubscribe; `send()` builds the `ApiError`, calls each listener with `(error, path)`, then throws the same error. `web/src/api/__tests__/http.spec.js`: T1.
- Decisions: none.
- Tests: T1: a 403 answer calls the listener once with the same `ApiError` instance and the path, the caller rejects with that instance; after the unsubscribe the listener is not called.
- Review focus: listeners run synchronously before the `throw`; a listener that throws would replace the caller's error (plan risk; the only listener cannot throw). Status 0 never reaches the listeners (the network `catch` throws earlier).
- Deviation from the plan: none.

## Increment 2: plan step "2. The notice flag in the household store"

- Commit: `c9eae66` feat(removed-member-redirect): add the removed-member notice flag to the household store
- Changes: `web/src/stores/household.js`: `removedNotice` ref, `showRemovedNotice()`, `clearRemovedNotice()`, returned.
- Decisions: none.
- Tests: none of its own; covered by T2, T3, T5 and T9.
- Review focus: `forget()` does not clear the flag (as planned); a sign-out right after a removal keeps the snackbar until its timeout.
- Deviation from the plan: none.

## Increment 3: plan step "3. `householdExit.js`"

- Commit: `8dfb5c7` feat(removed-member-redirect): exit a household the user was removed from
- Changes: `web/src/householdExit.js`: `exitHousehold` remembers whether it started on Today, replaces with `force: true` and then, if still on Today with a `currentId`, awaits `usePlanStore().load()`; new `NOT_MEMBER`, `exitRemoved` (one shared promise, `exiting`) and `watchRemoval`; the `TODO(TD-members-manage-ui-1)` comment is removed. `web/src/__tests__/householdExit.spec.js`: `onApiError` added to the http mock; helper `onPageWith(path, ids, current)`; T2–T6.
- Decisions: the plan reload needs three conditions (started on Today, still on Today, `currentId` set), so Leave from Settings does not load twice next to `TodayView`'s `onMounted`. `plan.load()` never rejects (`plan.js:31-43`), so `exitHousehold` still never rejects.
- Tests: T2 403 `NOT_MEMBER` on `/households/h2/rooms` with [h1, h2] → Today, `currentId` h1, notice set; T3 with [h1] → onboarding with the notice; T4 a role 403, `/households/h9/…`, `/households/h20/…` (prefix) and `/me` → no `GET /me`, notice false, route unchanged; T5 three 403s in one tick → one `GET /me`, one `router.replace`, `showRemovedNotice` once; T6 on Today → `plan.load` once, after `currentId` became h1. T10: the two existing exit tests pass unchanged.
- Review focus: the path match (`=== base` or `startsWith(base + "/")`); `exiting` cleared in `finally`; `exitRemoved(...).catch(() => {})` in the listener.
- Deviation from the plan: none.

## Increment 4: plan step "4. `App.vue`"

- Commit: `2391074` feat(removed-member-redirect): watch for removal and show the notice in the app shell
- Changes: `web/src/App.vue`: `watchRemoval(router)` with `onUnmounted` cleanup; `v-snackbar` `removed-notice` after `UpdateSnackbar`, outside `v-main`, closing through `clearRemovedNotice()`. `web/src/i18n/locales/members/en.json`, `ro.json`: `members.removedNotice`. `web/src/__tests__/App.spec.js`: T9.
- Decisions: none.
- Tests: T9: hidden at first; after `showRemovedNotice()` the snackbar (teleported, read from `document.body`) shows the Romanian text, and the English text after the language switch. The locale key parity test passes (T10).
- Review focus: the snackbar's default timeout closes it and clears the flag.
- Deviation from the plan: `members.removedNotice` moved from Step 6 into this commit, because the snackbar and T9 need it and every commit must pass on its own (GIT-3). No impact on scope or size.

## Increment 5: plan step "5. `MemberActionDialog.vue`"

- Commit: `95e93b3` feat(removed-member-redirect): treat a removed member's failed leave as a removal
- Changes: `web/src/components/MemberActionDialog.vue`: in `catch`, an own Leave failing with 403 or 404 closes the dialog, awaits `exitRemoved(router, householdId)` and returns, with no message. `web/src/components/__tests__/MembersSettings.spec.js`: the `householdExit.js` mock gains `exitRemoved`; T7 and T8.
- Decisions: none.
- Tests: T7 (`it.each` 403 "Not a member…", 404 "Member not found"): no error shown, `exitRemoved` called once with `"h1"`, `exitHousehold` not called, the dialog closed; T8: a 500 shows `members.leave.error` with the server reason, the dialog stays open, neither exit is called.
- Review focus: the `return` inside `catch` still runs `finally` (resets `pending`). The 403 from the API also starts the exit through the hook, and the dialog's call joins it. T5 covers concurrent listener calls only; T7 mocks `householdExit.js`, so the hook-then-dialog sequence is left to the manual check.
- Deviation from the plan: none.

## Increment 6: plan step "6. Texts"

- Commit: `9911710` fix(removed-member-redirect): use gender-neutral Romanian member texts
- Changes: `web/src/i18n/locales/members/ro.json`: `remove.label`, `remove.title`, `transfer.action`, `transfer.label`, `transfer.title`, `transfer.confirm` reworded as in the plan (TD-members-manage-ui-F1).
- Decisions: none.
- Tests: no test or e2e file uses the old strings (grep); the key parity test passes.
- Review focus: the Romanian wording; "lui {name}" before a female name is colloquial (the written form would be "Anei"), but neutral.
- Deviation from the plan: none (`removedNotice` went in with Increment 4).

## Increment 7: test finding F1 (round 2)

- Commit: `7c9eca7` fix(removed-member-redirect): clear the Today message when the household changes
- Changes: `web/src/views/TodayView.vue`: a `watch` on `household.currentId` sets `message` to `null`. `web/src/views/__tests__/TodayView.spec.js`: one test.
- Decisions: clear on the household change: it also covers the other sources of `message` (the room check-off, the Undo error of `TodayNotice`) and a household switch, where an action's error belongs to the household left. Correction (round 3, review F3): the claim "`currentId` changes only after `dropHousehold`'s `GET /me`" was wrong. `dropHousehold`'s synchronous `filter` changes `currentId` inside `send()`, before the `throw`, so the watcher ran before the `catch` and F1 was not fixed; see Increment 8.
- Tests: a Done answering the `NOT_MEMBER` 403 shows the error; after `householdIds` becomes `["h2"]` (what `dropHousehold` leaves) the alert is gone. The test fails without the fix.
- Review focus: the order of the `catch` and the `currentId` change (above); the watcher also clears an error on a plain switch from the switcher, which is wanted.
- Deviation from the plan: one more production file (`TodayView.vue`, 11 lines); 6 code files in all, within the budget.

## Increment 8: review finding F3 (round 3)

- Commit: `ef0cc30` fix(removed-member-redirect): skip a Done error when the household changed during the request
- Changes: `web/src/views/TodayView.vue`: `onRecord` notes `household.currentId` before the request; the `catch` returns without a message when it changed; the watcher's comment now names only messages already shown. `web/src/views/__tests__/TodayView.spec.js`: Increment 7's test rewritten in the real order, plus one test for the watcher.
- Decisions: keep the watcher: it still clears a message shown before a later change (a switch from the switcher, or the room check-off and Undo messages), which the `catch` check does not cover. The check skips every error of a request whose household changed meanwhile, including a 409 or a 500 during a plain switch: those also belong to the household left.
- Tests: F3: with `["h2", "h1"]`, the `post` mock filters `h1` out and then rejects with the `NOT_MEMBER` 403, as the hook does; `currentId` is `h2` and no alert is shown. It failed before the fix. Watcher: a Done 500 shows the error; after `householdIds` becomes `["h1", "h2"]` the alert is gone.
- Review focus: the order: the `catch` reads `currentId` after `dropHousehold`'s synchronous `filter`, so the check holds even though `GET /me` is still running.
- Deviation from the plan: none beyond Increment 7's (the same file).

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | web 390 passed, 0 failed (round 3); api not rerun: no change in `api/` since round 2 (251 passed) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems (round 3) |
| build: `npm --prefix web run build` | built (round 3) |

## Notes for testing

- Production code: 111 insertions and 8 deletions in 6 code files, plus about 8 lines in the two locale files; no dependency.
- Manual check as in the plan (emulators, two browsers; A owner, B member of H, B also in H2). The live Leave of a removed member answers 403, so the 404 branch is unit-tested only (T7).
- TD-members-manage-ui-1, -F1 and -F2 are closed in code and tests; `docs/TECH_DEBT.md` is left to task-doc-updates.
