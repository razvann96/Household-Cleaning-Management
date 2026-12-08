---
task: realtime-today
artifact: review
round: 1
plan_version: 2
reviewed_commit: e64286c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: realtime-today, round 1

## Reviewed

- `git diff main...e64286c`: 20 files, +2397 / -57 lines (1525 of them `api/package-lock.json`)
- build: built (only the existing chunk-size warning); test: API 158 passed, 0 failed; web 241 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `b4b9592` | 1. Rules | conforms: no recursive wildcard, no `write`; household, `stats`, `rooms`, `users`, `catalogRoomTypes` denied by default (SEC-11) |
| 2 | `004b2d2` | 2. `firebase.js` (+ `.env.example`, T5) | conforms: one `initializeApp`; emulator call only inside the literal `import.meta.env.DEV`; see F1 |
| 3 | `aab2999` | 3. `householdListener.js` (+ T6, T7) | conforms: per-listener `first` flag, one shared timer, `stop()` clears it; the `ready()` countdown is a sound completion of the plan's snippet |
| 4 | `219407d` | 4. `livePlan.js` | conforms; the non-`immediate` deviation is justified: `onMounted(() => plan.load())` always passes through `loading`, so the watch fires on every visit, and a persisted `loaded` state starts no short-lived listeners |
| 5 | `fb5566c` | 5. Plan store | conforms |
| 6 | `9013aea` | 7. Translations | conforms; order swap justified |
| 7 | `200076b` | 6. `TodayView.vue` + 9. web tests | conforms; `App.spec.js` needs no mock (no loaded Today with a household); see F2 |
| 8 | `ac03a6b`, `2415022` | 8. Rules tests | conforms: unique `rules-<uuid>` household, no `clearFirestore()`, `cleanup()` in `after` (TEST-4); top-level `catalogRoomTypes`/`users` paths are the real ones; see F3 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/firebase.js:21-28` | `firestoreEmulator` with a value without `:` (e.g. `localhost`) gives `host` = the value minus its last character and `port` = `NaN`; development-only misconfiguration, the SDK then fails and the chip shows "Updates paused" | JS-8 | none now; optionally return `null` when there is no `:` |
| F2 | minor | `web/src/views/TodayView.vue` | 229 lines (216 before), past VUE-1's ~200; the plan accepted it and the logic sits in the composable | VUE-1 | accepted as debt: split the loaded branch (e.g. the header with chip and Room button) into a component in a later task |
| F3 | nit | `api/package.json` | the dev deps `@firebase/rules-unit-testing` and `firebase` add 5 high `npm audit` findings (`@grpc/grpc-js` chain), dev only; `npm audit --omit=dev` reports 0 | SEC-10 | accepted as debt: recheck at the next dependency update |
| F4 | nit | `firestore.rules` | until the rules are deployed (`deploy`, out of scope) the real project keeps deny-all, so in production the chip always reads "Updates paused" | SEC-11 | none in code; task-doc-updates records it in `docs/KNOWN_ISSUES.md` |

Checked with no finding: no browser write (SEC-12); `isMember` does not read `resource`, so list queries pass; a missing household or `memberIds` fails the `get()` (denied); `stop()` on unmount, on sign-out (uid change) and on error; a stale listener cannot call back after unsubscribe; `since` (UTC midnight − 14 h) never misses a completion of the plan's day; own writes cause at most one extra refetch, kept harmless by D102; no debug output or dead code.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F2, F3 (F1, F4 need no change)

## Decision

approved: continue with task-testing.
