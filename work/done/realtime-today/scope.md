---
task: realtime-today
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: realtime-today
roadmap_item: realtime-today
---

# Scope: Real-time Today page

## Goal

When another member (or the same member on another device) records, undoes, adds, edits or deletes a chore, the open Today page refreshes its plan by itself within a few seconds, with no reload. Bonus +5 of stage 10.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `firestore.rules` let a signed-in member of a household read its `chores` and `completions` | Given a user whose uid is in the household's `memberIds`, when they read or query `households/{h}/chores` or `households/{h}/completions`, then the read is allowed |
| R2 | The rules deny those reads to non-members and signed-out users | Given a signed-in non-member or no auth, when they read either collection, then the read is denied |
| R3 | The rules deny every browser write and every other path (SEC-11, SEC-12) | Given a member, when they write a chore or completion, or read the household, a profile, stats or the catalog, then the request is denied |
| R4 | `web/src/firebase.js` gives a lazy Firestore instance of the same app; in development it connects to the Firestore emulator from `VITE_FIRESTORE_EMULATOR_HOST` (added to `web/.env.example`) | Given the module is imported, then no SDK starts until the getter is called; a production build contains no emulator connection |
| R5 | While Today shows a loaded plan, it listens (read-only) to the household's chores and to the completions from the start of the plan's day | Given Today is loaded, then exactly two listeners are active for the current household |
| R6 | A change after the first snapshots fetches the plan again from the API, once per burst (debounced about 1 s), without the loading state | Given the listeners are active, when another session completes a chore, then Today shows the new plan without a reload or spinner, and the first snapshots trigger no fetch |
| R7 | The listeners stop when Today unmounts or the user signs out | Given Today is open, when the user leaves the page or signs out, then both listeners are unsubscribed |
| R8 | A small chip shows "Live" while both listeners work and "Updates paused" after a listener error; the plan stays usable | Given a listener reports an error (e.g. permission denied), then the chip reads "Updates paused", the plan and its actions keep working, and no error state replaces the page |
| R9 | The chip's texts exist in Romanian and English | Given either language, then the chip shows translated text |

## Out of scope

- Live updates on Rooms, Room, All chores and History (follow-up).
- Computing the plan in the browser; the plan stays on the server (D80–D82).
- Any browser write to Firestore; offline persistence; a toast naming who changed what.
- Deploying the rules to a real project (`deploy`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Firestore `onSnapshot` on chores + today's completions, then refetch the plan from the API | plan logic stays in one place; reconnection by the SDK; `firebase` already a dependency | two rule blocks with a `get()` per evaluation (billed reads) | chosen |
| Listen to chores only | one listener, one rule block | an undo that leaves the chore untouched would not refresh the minutes used | rejected (user choice) |
| Rebuild the plan in the browser from listened documents | no API call per change | duplicates `api/src/plan.js`, far more code | rejected |
| Server-Sent Events from Express | no rules change | not the roadmap's Firestore listeners; fan-out code in every write route | rejected |
| Polling the plan | trivial | not real time; constant requests | rejected |
| Rules tests with `@firebase/rules-unit-testing` 4.x (dev dependency of `api/`) | the official tool; authenticated contexts per uid | a dev dependency (not counted) | chosen (anticipated by D24) |
| Rules tests with plain REST `fetch` (D24) | no dependency | hand-made tokens, harder to read | rejected |

Sources:

- https://firebase.google.com/docs/firestore/security/rules-conditions.md.txt
- https://docs.cloud.google.com/firestore/docs/security/rules-query
- https://npmjs.com/package/@firebase/rules-unit-testing
- https://web.dev/articles/eventsource-basics
- https://rxdb.info/articles/websockets-sse-polling-webrtc-webtransport.html

## Constraints and assumptions

- `firebase` ^13.4 already in `web/` (the `firebase/firestore` entry point): no new runtime dependency.
- Membership comes from `households/{h}.memberIds` through `get()` in the rules; the listeners' query filters on `doneAt` only (automatic single-field index).
- Rules tests run in `npm --prefix api test` inside `firebase emulators:exec` (TEST-5).
- The existing plan store's newest-request counter (D102) keeps only the latest refetch; the page's own writes also fire the listeners, which is harmless.

## Impact

- Code areas touched: `firestore.rules`, `web/src/firebase.js`, `web/.env.example`, `web/src/stores/plan.js` (or a small listener module), `web/src/views/TodayView.vue`, `web/src/i18n/locales/today/`, API rules tests.
- Blast radius: medium: opens the first browser reads of Firestore; the rules are the security boundary.
- Increment budget: fits (about 120 production lines, under 10 files; no runtime dependency).

## Split and placeholders

Not needed.

## Follow-ups

- realtime-other-pages: the same listen-then-refetch on Rooms, Room, All chores and History.

## Open questions

- None
