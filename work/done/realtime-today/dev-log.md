---
task: realtime-today
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: realtime-today

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Rules"

- Commit: `b4b9592` feat(rules): let household members read chores and completions
- Changes: `firestore.rules`: deny-all replaced by `isMember(householdId)` (a `get()` of `memberIds`) and two `allow read` blocks, on `households/{h}/chores/{id}` and `households/{h}/completions/{id}`; header comment rewritten
- Decisions: none; the snippet of the plan as written
- Tests: none in this step (T1–T3 in increment 8); T4 (`firestore-rules.test.js`, existing) still passes: `test-firestore-rules/*` stays denied
- Review focus: no recursive wildcard, no `write` anywhere; the household document, `stats`, `rooms`, `users`, `catalog*` stay denied by default
- Deviation from the plan: none

## Increment 2: plan step "2. `firebase.js`" (with `.env.example` and T5)

- Commit: `004b2d2` feat(web): add a lazy Firestore instance with the development emulator
- Changes: `web/src/firebase.js`: private lazy `firebaseApp()` shared by `getAppAuth()` and the new `getAppDb()`; pure `firestoreEmulator(env)`; `getAppDb()` connects to the emulator only inside a literal `import.meta.env.DEV`; `web/.env.example`: `VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`; `web/src/__tests__/firebase.spec.js`: T5
- Decisions: `.env.example` and T5 ship with this step (the plan lists them under Files/Tests, not under a step)
- Tests: T5: `firestoreEmulator` gives `{ host, port }` (trimmed) in development, `null` in a production build and for a blank value
- Review focus: `emulatorUrl` and `getAppAuth` behaviour unchanged; one `initializeApp` for both services
- Deviation from the plan: none

## Increment 3: plan step "3. `householdListener.js`" (with T6, T7)

- Commit: `aab2999` feat(web): add the debounced household listeners on chores and completions
- Changes: `web/src/householdListener.js`: `watchHousehold({ householdId, since, onChange, onReady, onError, delay })` → `stop`; `web/src/__tests__/householdListener.spec.js`: T6, T7
- Decisions: `ready()` (undefined in the plan's snippet) counts down from 2, so `onReady` runs once, after both first snapshots; `onReady` defaults to a no-op
- Tests: T6: the two targets (chores; completions with `where("doneAt", ">=", since)`), no `onChange` for the first snapshots, `onReady` once after both, three later snapshots within 1 s give one `onChange` (fake timers); T7: `stop()` calls both unsubscribes and a pending timer never fires; an error callback calls `onError` once with the error
- Review focus: per-listener `first` flag, one shared timer
- Deviation from the plan: none

## Increment 4: plan step "4. `livePlan.js` (composable)"

- Commit: `219407d` feat(web): add the live plan composable that refetches on household changes
- Changes: `web/src/livePlan.js`: `useLivePlan()` → `{ status }`; a multi-source `watch` on loaded, `currentId`, `plan.day`, `uid`; `since` = `Date.parse(day) - 14 h`; `onChange` → `plan.refresh()`, `onReady` → `live`, `onError` → `paused` + stop; `onUnmounted(stop)`
- Decisions: also requires `day` before starting (an `undefined` day would give an invalid `since`)
- Tests: covered through the view (T8, T9, increment 7)
- Review focus: the watch is **not** `immediate` (see deviation); `onError` stops the other listener too
- Deviation from the plan: no `immediate`. Why: the plan store outlives the page, so on a second visit `state` is still `loaded` at setup; an immediate watch would start listeners that `load()` stops a moment later (`loading`) and starts again (`loaded`). Every visit calls `load()`, which goes through `loading` to `loaded`, so the watch fires anyway (plan Step 4, last bullet). Impact: one subscription per visit instead of two

## Increment 5: plan step "5. Plan store"

- Commit: `fb5566c` feat(plan): expose the silent plan refresh
- Changes: `web/src/stores/plan.js`: `refresh` in the returned object; its comment names the live listeners
- Decisions: none
- Tests: existing store/view tests unchanged
- Review focus: none
- Deviation from the plan: none

## Increment 6: plan step "7. Translations"

- Commit: `9013aea` feat(today): add the live status texts in Romanian and English
- Changes: `web/src/i18n/locales/today/{ro,en}.json`: `today.live.on`, `today.live.paused`
- Decisions: none
- Tests: T10 (existing `locales.spec.js`): same keys in ro and en, passes
- Review focus: none
- Deviation from the plan: committed before step 6, so the view's commit already has its texts

## Increment 7: plan step "6. `TodayView.vue`" (with step 9's web tests, T8, T9)

- Commit: `200076b` feat(today): refresh the plan live and show the live status chip
- Changes: `web/src/views/TodayView.vue`: `const { status: liveStatus } = useLivePlan()`; a `v-chip` (`size="small"`, `variant="tonal"`, `success`/`warning`, `data-testid="live-chip"`, no icon) above the Room button when `liveStatus !== 'off'`; `web/src/views/__tests__/TodayView.spec.js`: `vi.mock("@/householdListener.js")`, `watchHousehold.mockReturnValue(stop)` after `vi.resetAllMocks()`, an auth user in `mountToday()`, T8, T9
- Decisions: `mountToday()` sets `useAuthStore(pinia).user` (the composable needs a uid); the mock lands in this commit so no spec reaches real Firestore. `App.spec.js` needs no mock: none of its tests reaches a loaded Today with a household and a `day` (its `/` tests have no `currentId`), and the suite passes with no warning
- Tests: T8: after the load, `watchHousehold` once with `h1` and `since` = `2026-12-06T10:00:00Z`; `onChange` sends a second GET while the rows stay (no spinner), the same-`day` answer replaces the plan, `watchHousehold` still called once, `stop` not called; unmount calls `stop`. T9: no chip before `onReady`; `onReady` → `Actualizat live`; `onError` → `Actualizări oprite`, `stop` called, no alert, rows stay, Done still posts and removes the row; English: `Live`, `Updates paused`
- Review focus: `TodayView.vue` is now 229 lines (VUE-1 ~200; the plan accepted it and kept the logic in the composable)
- Deviation from the plan: step 9's web tests are in this commit (they need the view and the mock together, GIT-3)

## Increment 8: plan step "8. Rules tests" (with the dev dependencies)

- Commits: `ac03a6b` test(rules): check member reads and denied paths with the rules unit-testing library; `2415022` test(rules): read an unseeded catalog document in the denied-paths test
- Changes: `api/package.json`, `api/package-lock.json`: dev deps `@firebase/rules-unit-testing` ^6.0.0, `firebase` ^13.4.0; `api/test/firestore-rules-members.test.js`: T1–T3
- Decisions: `catalog/*` of the plan is the real top-level `catalogRoomTypes/*` (`api/src/db/catalog.js`), `users/{uid}` is top-level; `setLogLevel("error")` silences the SDK's warning on every denied write. The second commit stops seeding `catalogRoomTypes/kitchen` (other test files use the catalog in the same project, TEST-4) and reads the unseeded `catalogRoomTypes/<the test's household ID>` instead: a denial needs no document
- Tests: T1: a member's `get` of a chore, the chores list and the `doneAt >=` completions query succeed and return the seeded documents; T2: a non-member and a signed-out context fail on both queries; T3: a member's `set` on a chore and a completion, and reads of the household, `stats/2026-12`, `users/{uid}` and a catalog document, fail
- Review focus: a unique `rules-<uuid>` household, no `clearFirestore()` (TEST-4), `cleanup()` in `after`
- Deviation from the plan: none. Note: the two dev deps bring 5 new high `npm audit` findings, all in the `@grpc/grpc-js` chain (`@grpc/grpc-js`, `@firebase/firestore`, `@firebase/firestore-compat`, `firebase`, `@firebase/rules-unit-testing`); main had 14, the branch 19, all dev only; `npm audit --omit=dev` reports 0

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 158 passed, 0 failed (one earlier run hung in the existing `seed-demo.test.js` and was stopped after 10 min; the rerun passed in 15 s) |
| test: `npm --prefix web run test:unit -- --run` | 241 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` with both emulator variables set | built; `getAppDb` compiles to `getFirestore(app)` with no emulator call; the `connectFirestoreEmulator` text left in `dist` is the SDK's own function body, and the host appears only in the inlined `import.meta.env` (as the Auth host already did) |

## Notes for testing

- Setup: `web/.env.local` from `web/.env.example`, including `VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`; start the emulators, the API and the web app (`AGENTS.md`).
- Two windows (e.g. a normal and a private one) signed in as two members of the same household, both on Today: Done, Undo, and a chore add/delete on Rooms in one window update the other within about 2 s, with no spinner; the chip reads "Actualizat live" / "Live".
- Stopping the Firestore emulator, or removing a member from `memberIds`, shows "Actualizări oprite" / "Updates paused"; the plan and Done keep working. Retry or the next visit subscribes again.
- Without `VITE_FIRESTORE_EMULATOR_HOST` in development the SDK reaches the real project: the chip then shows "Updates paused".
