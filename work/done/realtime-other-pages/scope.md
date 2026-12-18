---
task: realtime-other-pages
artifact: scope
version: 1
status: confirmed
branch: realtime-other-pages
roadmap_item: new        # follow-up "realtime-other-pages" (found in realtime-today)
---

# Scope: Live updates on Rooms, Room and All chores

## Goal

A member who has Rooms, a Room page or All chores open sees rooms and chores changed in another session (another member or another device) without reloading, as Today already does (D121–D125).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `firestore.rules` let a member read `households/{h}/rooms/*`, read only (SEC-11, D122) | Given the rules emulator, a member's read of a room succeeds, a non-member's read and any browser write to a room are denied |
| R2 | The listener module can watch the household's rooms and chores (no completions, no `since`) besides Today's chores and completions | Given a listener on rooms and chores, when a room or a chore changes after both first snapshots, then `onChange` runs once after the debounce |
| R3 | The rooms and chores stores refetch silently: no `loading` state, the old list kept on failure | Given a loaded store, when a silent refetch runs, then `state` never leaves `loaded` and a failed refetch leaves the list unchanged |
| R4 | While Rooms shows loaded rooms, a room or chore change elsewhere refetches rooms and chores silently | Given Rooms is open, when another session adds a room, then its card appears without a reload or a loading spinner |
| R5 | While a Room page is loaded, a change elsewhere refetches silently; a room deleted elsewhere shows the existing "not found" state | Given a Room page is open, when another session renames a chore of the room or deletes the room, then the new title shows, or "not found" |
| R6 | While All chores is loaded, a chore change elsewhere refetches the chores silently; the URL's sort and filters stay | Given All chores with a filter in the URL, when another session edits a chore, then the list updates and the filter stays |
| R7 | Today's "Live" / "Updates paused" chip becomes one shared component, shown on Today, Rooms, Room and All chores with D125's meanings | Given any of the four pages, when both first snapshots arrive the chip reads "Live"; after a listener error it reads "Updates paused" and both listeners stop until the next load |
| R8 | Listeners stop when the page unmounts and restart on a household switch or a sign-in change | Given a live page, when the user leaves it or switches household, then no listener of the old page or household stays open |
| R9 | Today's live behaviour is unchanged | Given the existing Today live tests, when they run after the change, then they pass unchanged or with only import changes |

## Out of scope

- History (paged; needs its own refetch design): follow-up `history-live`.
- Calendar, Settings and members' or the household document's changes (names, time zone, members).
- The midnight roll-over of `due` while a page stays open (no data change triggers it).
- A shown "offline" state (KI-realtime-today-3) and the refetch failure sign (KI-realtime-today-2).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Firestore `onSnapshot` on rooms and chores, then a refetch from the API (as D121) | the same pattern and module as Today; the server still computes `due` and freshness; no dependency | one more rules path; reads billed per changed document | chosen |
| Chores listener only, no rules change | no rules change | an empty room added, or a room renamed without chores, is not seen | rejected (the user's choice) |
| Refetch on window focus or visibility | no rules, no listeners | not live while the page stays in view | rejected |
| Polling the API every N seconds | simple | wasted requests and reads; delay up to N | rejected |
| Server-Sent Events from the API | no browser Firestore reads | needs change notification inside the API and a long-lived connection on the host | rejected |

Sources:

- https://firebase.google.com/docs/firestore/query-data/listen
- https://firebase.google.com/docs/firestore/pricing
- https://firebase.google.com/docs/firestore/real-time_queries_at_scale

## Constraints and assumptions

- `firebase` ^13.4.0 (already a dependency of `web/`); `@firebase/rules-unit-testing` for the rules test (D124).
- The chores list route reads no completions: a completion updates the chore's `lastDoneAt` and `nextDueAt`, so the chores listener covers it.
- KI-realtime-today-1, -3 and -4 now also apply to these three pages: in production the chip reads "Updates paused" until `deploy` deploys the rules.
- `RoomView.vue` is already 206 lines (VUE-1, about 200): adding the chip must not grow it much, or a part moves out.

## Impact

- Code areas touched: `firestore.rules`, `web/src/householdListener.js`, `web/src/livePlan.js` (or a new shared composable), `web/src/stores/rooms.js`, `web/src/stores/chores.js`, a new chip component, `TodayView.vue`, `RoomsView.vue`, `RoomView.vue`, `ChoresView.vue`; the chip keeps Today's message keys or moves them to a shared locale file; API rules test, web unit tests.
- Blast radius: medium: widens the browser-readable Firestore paths (security boundary) and touches Today's live code.
- Increment budget: fits at the limit (about 10 production files, about 150 lines, no new dependency). If planning counts more than 10, All chores (R6) moves to a follow-up.

## Split and placeholders

None planned; see the budget fallback above.

## Follow-ups

- history-live: live History, with a "New entries" button or a first-page refetch.

## Open questions

- None
