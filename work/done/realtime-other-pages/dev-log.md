---
task: realtime-other-pages
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: realtime-other-pages

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Rules (R1)"

- Commit: `635eacb` feat(rules): let members read a household's rooms for the live pages
- Changes: `firestore.rules`: `allow read` on `households/{h}/rooms/{roomId}` for members, header comment names rooms and the four live pages; `api/test/firestore-rules-members.test.js`: a seeded room `r1`, one new test
- Decisions: none
- Tests: T1: a member's `getDoc` and list of rooms succeed; a member's `setDoc` on the room fails; a non-member's and a signed-out list fail
- Review focus: the match is per document (no `{document=**}`) and read only (SEC-11, SEC-12)
- Deviation from the plan: T1 is committed with its step, not in Step 7 (GIT-3: tests pass after every commit); the same holds for T2–T8 below

## Increment 2: plan step "2. Listener variant (R2)"

- Commit: `bad08f0` feat(live): listen to a household's chores and rooms for the list pages
- Changes: `web/src/householdListener.js`: `rooms = false` option; the second listener is the rooms collection or, as before, the completions since `since`; `web/src/__tests__/householdListener.spec.js`: one new test
- Decisions: none
- Tests: T2: `rooms: true` targets `households/h1/chores` and `households/h1/rooms` (no filter), `onReady` once after both first snapshots, a burst on both runs `onChange` once after 1000 ms. T9: the two existing tests pass unchanged
- Review focus: the ready count stays 2 in both modes
- Deviation from the plan: none

## Increment 3: plan step "3. Silent refresh in the stores (R3)"

- Commit: `5f5c59f` feat(live): refresh the rooms and chore lists silently
- Changes: `web/src/stores/rooms.js`, `web/src/stores/chores.js`: a `latest` counter, bumped by `load()` and `reset()`; `refresh()` exported; `web/src/stores/__tests__/rooms.spec.js`, `chores.spec.js`: a `refresh` describe each
- Decisions: the chores `refresh()` fetches only `GET /chores`, so the zone and members stay from `load()` (as the plan)
- Tests: T3/T4: a loaded store's `refresh()` replaces the list while `state` stays `loaded`; a rejected GET resolves and keeps the list; an answer arriving after `reset()` writes nothing. T4 also checks that only the chores GET is called and the zone is kept
- Review focus: `load()` bumps `latest` before its own (unguarded) GET, so a refresh started earlier never overwrites a newer load
- Deviation from the plan: none

## Increment 4: plan step "4. Generic composable (R4–R8)"

- Commit: `8cb7ec7` refactor(live): share one live-household watcher between Today and the list pages
- Changes: `web/src/livePlan.js` → `web/src/liveUpdates.js` (`git mv`): `useLiveHousehold({ loaded, day, onChange })`, `useLivePlan()`, `useLiveLists(loaded)`; `web/src/views/TodayView.vue`: the import path
- Decisions: the mode is chosen by whether the `day` option was passed (`day !== undefined`), not by its value (critique suggestion 3): Today with no day yet waits instead of starting a rooms listener. Without `day` the third watch source is a constant `null`, so the four-source shape and the Object.is comparison stay as in D125. Critique suggestion 1 (an extra `GET /rooms` on All chores when the rooms store is still loaded from Rooms) is left as is: harmless, and it keeps one wrapper
- Tests: T9: the 38 `TodayView.spec.js` tests pass unchanged
- Review focus: `withDay && !dayKey` keeps Today's old guard; the list pages need no day
- Deviation from the plan: the TodayView import moves in this commit rather than in Step 6, so the build passes after the rename (GIT-3)

## Increment 5: plan step "5. `LiveChip.vue` (R7)"

- Commit: `b6df7bb` refactor(live): move the live chip into a LiveChip component
- Changes: `web/src/components/LiveChip.vue`: new, prop `status` (required, validated), same chip, keys and test id; `web/src/views/TodayView.vue`: `<LiveChip :status="liveStatus" class="mb-4 mr-2" />` in place of the inline chip (222 → 213 lines)
- Decisions: Today's part of Step 6 is done here, so the component is used in the commit that adds it
- Tests: T9: `TodayView.spec.js` passes unchanged (keys, test id, colours)
- Review focus: the class falls through to the `v-chip` root; nothing renders when `off`
- Deviation from the plan: none beyond the order above

## Increment 6: plan step "6. Pages (R4–R7)" and the spec changes of Step 7

- Commit: `5b3106b` feat(live): follow other sessions' changes on Rooms, a Room page and All chores
- Changes: `web/src/views/RoomsView.vue`: `useLiveLists(() => rooms.state === "loaded")`, chip first in `BasePage`; `web/src/views/RoomView.vue`: `useLiveLists` while both stores are loaded, chip before the state chain, `TODO(TD-realtime-other-pages-1)`; `web/src/views/ChoresView.vue`: `useLiveLists(() => chores.state === "loaded")`, chip first; specs: the `@/householdListener.js` mock and `stop` in `RoomsView`, `RoomView`, `ChoresView` (plus a uid in `mountView` for the first two), and the bare mock in `App.spec.js` and `SignInView.spec.js`
- Decisions: each chip sits before the first `v-if` of the page's state chain, so it never splits a `v-if`/`v-else-if` chain
- Tests: T5: Rooms listens with `{ householdId: "h1", rooms: true }`, no chip before `onReady`, "Live" after it, a new room's card after `onChange` with no spinner and no listener restart, "Updates paused" and `stop` after `onError`; a separate test checks `stop` on unmount. T6: `rooms.reset()` stops the listener, and the next load for `h2` starts one for `h2`. T7: Room page chip "Live", a renamed chore's new title after `onChange`, "not found" (chip still shown) after a second `onChange` without the room. T8: at `/chores?room=k&sort=title`, an edited chore's row updates, the route query is unchanged, chip "Live" (the no-spinner check was dropped in increment 8: it ran after the refetch had settled, so it could not fail)
- Review focus: `RoomView.vue` is 214 lines (tech debt row 1); the dialogs under `v-if="room"` unmount when a room deleted elsewhere drops out
- Deviation from the plan: `App.spec.js` and `SignInView.spec.js` needed the listener mock (the plan expected it might for `App`; `SignInView` was not listed): without it the full run reported 6 unhandled `getAppDb` rejections, because a test in each mounts `/rooms` with a signed-in user (`SignInView`: `/sign-in?redirect=/rooms`; `App`: `mountApp("/rooms", …)`), and Rooms now starts the listener. Test files only, no budget impact

## Increment 7: plan step "7. Tests and existing specs" (e2e)

- Commit: `df913cc` test(e2e): check that Rooms shows the live chip through the real rules
- Changes: `web/e2e/smoke.spec.js`: after the household lands on `/rooms`, expect the live chip with "Actualizat live"
- Decisions: the plan asks the e2e to pass "with the chip showing on Rooms", but "Updates paused" would also be a chip; the assertion on the Live text makes the run prove that the real listeners pass the emulator's rules
- Tests: the smoke journey, with the new check
- Review focus: none
- Deviation from the plan: one assertion added to an existing e2e test (it only strengthens it, TEST-7)

## Increment 8: T8 clean-up

- Commit: `0eb88ca` test(chores): drop a no-spinner check that ran after the refetch
- Changes: `web/src/views/__tests__/ChoresView.spec.js`: the `.v-progress-circular` check removed from T8
- Decisions: T5 keeps its no-spinner check, which runs before the refetch answers
- Tests: T8 still checks the updated row, the unchanged query and the chip
- Review focus: none
- Deviation from the plan: none

## Size

Production code: about 150 added and 32 removed lines in 10 files (`git diff --stat 2249f35..HEAD`, without tests), against the plan's estimate of about 110. Most of the difference is comments and the store `refresh()` bodies. It is within the 300-line budget, with no new dependency.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 263 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 505 passed, 0 failed, no unhandled errors, no Vue warnings |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeds |
| e2e: `npm --prefix web run test:e2e` | 1 passed |

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`, start), sign in in two browser sessions (one in a private window) as two members of one household.
- Rooms: add or rename a room in one session; the other shows it within about 2 s, without a spinner, and the chip says "Actualizat live".
- Room page: rename a chore or delete the room in one session; the other shows the new title or "not found".
- All chores: set a sort and a filter, then edit a chore elsewhere; the row updates and the URL keeps the sort and filters.
- An own write echoes back as a refetch about 1 s later (accepted in the plan's risks). In production the rules must be deployed first, or every live page shows "Actualizări oprite".
