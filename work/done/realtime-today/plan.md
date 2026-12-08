---
task: realtime-today
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Real-time Today page

## Summary

`firestore.rules` open read-only access to `households/{h}/chores` and `households/{h}/completions` for signed-in members (a `get()` of the household's `memberIds`), and deny everything else (SEC-11, SEC-12). The web app gets a lazy Firestore instance of its single Firebase app. While Today shows a loaded plan, a small listener module watches the two collections and, after the first snapshots, calls the plan store's silent `refresh()` once per burst (1 s debounce). A chip shows "Live" or "Updates paused". The plan is still computed only by the API (D80–D82).

## Context

- `firestore.rules`: one deny-all match today (D6); the emulator loads it through `firebase.json`.
- `api/test/firestore-rules.test.js`: REST deny test (D24). It stays unchanged (TEST-7) and still passes, because `test-firestore-rules/*` stays denied.
- `web/src/firebase.js`: lazy `getAppAuth()`, `emulatorUrl(env)`, the literal `import.meta.env.DEV` branch so a build drops the emulator code.
- `web/src/stores/plan.js`: `refresh()` already fetches without changing `state` and never rejects; the newest-request counter (D102) keeps the latest answer. It is private today.
- Plan answer: `day` (`YYYY-MM-DD`, household zone), but no time zone; `startOfDay` exists only in `api/src/dates.js`.
- Completion: `doneAt` Timestamp (the real instant today, local noon for an earlier day). Household: `memberIds`.
- `AppNavigation.signOut()` pushes `sign-in`, which unmounts Today; a sign-out in another tab only clears `auth.user` (KI-auth-web-google-4).
- `TodayView.vue` is already 216 lines (VUE-1 ~200), so the logic goes into a composable and the view gets only a call and the chip.
- `@firebase/rules-unit-testing` is now at 6.0.0 (peer `firebase ^13`), not the 4.x that the scope names. Same tool, current major.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `firestore.rules` | modify | member reads of chores and completions; nothing else |
| 2 | `web/src/firebase.js` | modify | one lazy app; `getAppDb()`; `firestoreEmulator(env)` parser |
| 3 | `web/.env.example` | modify | `VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` |
| 4 | `web/src/householdListener.js` | create | `watchHousehold(...)`: two `onSnapshot` listeners, skip first, debounce, stop |
| 5 | `web/src/livePlan.js` | create | composable `useLivePlan()`: start/stop on plan, household, user; `status` |
| 6 | `web/src/stores/plan.js` | modify | export `refresh` |
| 7 | `web/src/views/TodayView.vue` | modify | call `useLivePlan()`; the chip |
| 8 | `web/src/i18n/locales/today/{ro,en}.json` | modify | `today.live.on`, `today.live.paused` |
| 9 | `api/package.json`, lock | modify | dev deps `@firebase/rules-unit-testing@^6.0.0`, `firebase@^13.4.0` (its peer) |

## Steps

### Step 1. Rules

Replace the deny-all match with two explicit blocks. No recursive wildcard under `households/{h}`: the household document, `stats`, `rooms`, `users` and `catalog` stay denied by default. Update the header comment: browsers write nothing; members may only read these two collections for the live Today page.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // The caller's uid is in the household's memberIds; a missing household fails the get(): denied.
    function isMember(householdId) {
      return request.auth != null && request.auth.uid in
        get(/databases/$(database)/documents/households/$(householdId)).data.memberIds;
    }
    match /households/{householdId}/chores/{choreId} {
      allow read: if isMember(householdId);
    }
    match /households/{householdId}/completions/{completionId} {
      allow read: if isMember(householdId);
    }
  }
}
```

The condition does not read `resource`, so collection queries pass the rule check (rules are not filters).

### Step 2. `firebase.js`

- `let app = null; function firebaseApp() { app ??= initializeApp(firebaseOptions(import.meta.env)); return app; }`. `getAppAuth()` uses it, so Auth and Firestore share one app.
- `export function firestoreEmulator(env)` is pure (JS-8). It takes `VITE_FIRESTORE_EMULATOR_HOST`, trimmed, and returns `{ host, port: Number(port) }` split at the last `:` when `env.DEV` is true and the value is non-blank; otherwise it returns `null`.
- `export function getAppDb()` is lazy: `getFirestore(firebaseApp())`, then, inside a literal `if (import.meta.env.DEV)`, `connectFirestoreEmulator(db, host, port)` when the parser gives a value. Keep `emulatorUrl` and its spec unchanged.

### Step 3. `householdListener.js`

`watchHousehold({ householdId, since, onChange, onError, delay = 1000 })` returns `stop()`:

- Use `collection(getAppDb(), "households", householdId, "chores")` and `query(collection(..., "completions"), where("doneAt", ">=", since))`.
- Each listener skips its own first snapshot, with its own flag and not a shared one. Every later snapshot restarts one shared timer, and `onChange` runs when the timer fires.
- An error callback calls `onError(error)` once. That listener is dead, because the SDK does not retry after an error.
- `stop()` unsubscribes both listeners and clears the timer. It is idempotent.
- `onReady()` runs once both first snapshots have arrived, so the chip shows Live only when both listeners work. It is an optional fourth callback.

```js
function listen(target) {
  let first = true;
  return onSnapshot(
    target,
    () => {
      if (first) {
        first = false;
        return ready();
      }
      clearTimeout(timer);
      timer = setTimeout(onChange, delay);
    },
    (error) => onError(error),
  );
}
```

### Step 4. `livePlan.js` (composable)

`useLivePlan()` reads the plan, household and auth stores and returns `{ status }`, which is `"off" | "live" | "paused"`.

- A `watch` on an array of getter sources, `[() => plan.state === "loaded", () => household.currentId, () => plan.plan?.day, () => auth.user?.uid]` (immediate). Vue compares each source with `Object.is`, so a refetch that assigns a new `plan.plan` with the same `day` does not fire it; a single getter returning a new array would fire on every refresh. The key changes on the first load, a household switch, a new day after a refetch and a sign-out. On each change: stop the current watch, set `status = "off"`, and start again only if the plan is loaded and both IDs are present.
- `since` is `new Date(Date.parse(day) - 14 * HOUR)`: UTC midnight of the day key minus the largest zone offset (+14 h). It is never later than local midnight in any zone, so no completion of the plan's day is missed. The few earlier ones only add documents to the first snapshot, and a change to one only causes a harmless refetch (D82 stays server-side).
- `onChange` calls `plan.refresh()`, which does not touch the loading state (R6). `onReady` sets `live`. `onError` sets `paused` and calls `stop()`, so the other listener stops too. It subscribes again on the next key change, for example after the Retry button or the next visit's `load()`.
- `onUnmounted(stop)` (R7).
- `load()` on every visit sets `state` to `loading`, then `loaded`, so a remount restarts the listeners.

### Step 5. Plan store

Add `refresh` to the returned object. Nothing else changes.

### Step 6. `TodayView.vue`

- `const { status: liveStatus } = useLivePlan();`. Destructure the ref so the template unwraps it.
- In the loaded branch, above the Room button, add a small `v-chip` (`size="small"`, `variant="tonal"`, `data-testid="live-chip"`), shown with `v-if="liveStatus !== 'off'"`. Its text is `t(liveStatus === 'live' ? 'today.live.on' : 'today.live.paused')`, and `color` changes with the status. Use no icon, as for the alert (no icon font). The chip is only text, so it adds no touch target.

### Step 7. Translations

| Key | ro | en |
| --- | --- | --- |
| `today.live.on` | Actualizat live | Live |
| `today.live.paused` | Actualizări oprite | Updates paused |

### Step 8. Rules tests

Add a new file, `api/test/firestore-rules-members.test.js`, built on `@firebase/rules-unit-testing`:

- In `before`, call `initializeTestEnvironment({ projectId: "demo-household-cleaning", firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8") } })`. The host comes from `FIRESTORE_EMULATOR_HOST`.
- Seed with `withSecurityRulesDisabled` under a household ID of `rules-${randomUUID()}`: the household (`memberIds: [member]`), one chore, one completion, a `stats/2026-12` document and `users/{member}`.
- Never call `clearFirestore()`. `node --test` runs files in parallel on the same emulator project (TEST-4). Call `testEnv.cleanup()` in `after`.
- Queries match the web's: `getDocs(query(collection(db, "households", h, "completions"), where("doneAt", ">=", since)))` and `getDocs(collection(..., "chores"))`.

### Step 9. Web tests, then the full suite

- Add `vi.mock("@/householdListener.js")` to `TodayView.spec.js`. In `beforeEach`, after `vi.resetAllMocks()`, set `watchHousehold.mockReturnValue(stop)`.
- Check `App.spec.js`. It mocks `@/firebase.js` with only `getAppAuth`. If any of its tests reach a loaded Today, add the same mock there.

## Interfaces and data

- Firestore rules, browser side: `get`/`list` on `households/{h}/chores/*` and `households/{h}/completions/*` for members only. No write anywhere.
- Web: `getAppDb()`, `firestoreEmulator(env)`, `watchHousehold({ householdId, since, onChange, onReady, onError, delay })` → `stop`, `useLivePlan()` → `{ status }`, and `plan.refresh` exported.
- Config: `VITE_FIRESTORE_EMULATOR_HOST` (development only).
- No API change, no data model change, no index (a single-field range on `doneAt`).
- Dependencies: dev deps in `api/` only, `@firebase/rules-unit-testing` ^6.0.0 and `firebase` ^13.4.0 (its peer, the same major as `web/`). No new runtime dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/firestore-rules-members.test.js` | a member's `get` of a chore, its chores list and the `doneAt >=` completions query succeed | R1 | new |
| T2 | same | a non-member and an unauthenticated context fail on the chores list and on the completions query | R2 | new |
| T3 | same | a member's `set` on a chore and on a completion, and their reads of the household, `stats/*`, `users/{uid}` and `catalog/*`, fail | R3 | new |
| T4 | `api/test/firestore-rules.test.js` | REST read and write of another path: 403 | R3 | existing |
| T5 | `web/src/__tests__/firebase.spec.js` | `firestoreEmulator`: `{ host, port }` in development, `null` in a production build and for a blank value | R4 | new |
| T6 | `web/src/__tests__/householdListener.spec.js` (mocks `firebase/firestore`, `@/firebase.js`) | two listeners on the right paths with `where("doneAt", ">=", since)`; first snapshots: no `onChange`, `onReady` once both arrive; three later snapshots within 1 s give one `onChange` (fake timers) | R5, R6 | new |
| T7 | same | `stop()` calls both unsubscribe functions and a pending timer never fires; an error callback calls `onError` | R7, R8 | new |
| T8 | `web/src/views/__tests__/TodayView.spec.js` | after the load, `watchHousehold` is called once with `h1` and `since` = `2026-12-06T10:00:00Z`; its `onChange` gets `GET` again and the new plan (same `day`) shows with no loading state, and `watchHousehold` is still called only once; unmount calls `stop` | R5, R6, R7 | new |
| T9 | same | `onReady` → chip `Actualizat live`; `onError` → `Actualizări oprite`, rows and Done still there, no error state; English text in `en` | R8, R9 | new |
| T10 | `web/src/i18n/__tests__/locales.spec.js` | same keys in ro and en | R9 | existing |

Commands: install (`npm --prefix api install -D @firebase/rules-unit-testing@^6.0.0 firebase@^13.4.0`), then test, lint and build from `AGENTS.md`. Checks without tests:

- Production build: with `VITE_FIRESTORE_EMULATOR_HOST` in `.env.local`, run `npm --prefix web run build`. No `connectFirestoreEmulator` call may run in `dist` (the same check as auth-web-google E12; the inlined host string may appear).
- Manual, two sessions on the emulators with `VITE_FIRESTORE_EMULATOR_HOST` in `web/.env.local`: two windows on Today as members of the same household. Done in one window updates the other within about 2 s with no spinner. Undo and a chore add/delete on Rooms update the other window as well. The chip reads Live. Stopping the Firestore emulator, or a member removed from `memberIds`, shows "Updates paused".

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 130 changed lines in 8 files (rules ~20, firebase.js ~25, listener ~35, composable ~35, view ~12, store 1, locales 4, .env.example 2). New runtime dependencies: none.
- Increment budget: fits.

## Risks

- Rules open the first browser reads: T1–T4 cover member, non-member, signed-out, writes and the other paths. There is no recursive match.
- `get()` in the rules costs one billed read per evaluation: accepted in the scope, and evaluated once per listener start, not per document.
- Own writes also fire the listeners, which leads to one extra refetch about 1 s after `complete()`'s refresh. D102 keeps the newest answer, so this is harmless.
- `vi.resetAllMocks()` in the existing spec clears the listener mock's return value. Step 9 re-sets it.
- Without `VITE_FIRESTORE_EMULATOR_HOST` in development, the SDK reaches the real project. The chip then shows "Updates paused" and the page keeps working (R8). `.env.example` documents the variable.

## Changes since the previous version

| Change | Answers |
| --- | --- |
| Step 4 watches an array of getter sources (element-wise `Object.is`), so a refresh with the same `day` keeps the listeners | C1 |
| T8 asserts `watchHousehold` is called once after `onChange` and the refetched plan | C1 |
| Context: `TodayView.vue` is 216 lines | suggestion |
