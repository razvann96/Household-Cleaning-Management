---
task: realtime-other-pages
artifact: pr
branch: realtime-other-pages
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/74
---

# feat(live): live updates on Rooms, a Room page and All chores

## Summary

A member who has Rooms, a Room page or All chores open now sees rooms and chores changed in another session (another member or another device) without reloading, as Today already does. Two read-only Firestore listeners (chores and rooms) trigger a silent refetch from the API about 1 s after a change, and the "Live" / "Updates paused" chip is now a shared component shown on all four pages.

## Changes

- `firestore.rules`: members may read `households/{h}/rooms/{roomId}` (read only, per document; no write, no recursive wildcard)
- `web/src/householdListener.js`: option `rooms: true` listens to the household's chores and rooms instead of chores and completions
- `web/src/livePlan.js` → `web/src/liveUpdates.js`: one generic `useLiveHousehold`, with `useLivePlan()` (Today, unchanged behaviour) and `useLiveLists(loaded)` (Rooms, Room, All chores)
- `web/src/stores/rooms.js`, `web/src/stores/chores.js`: silent `refresh()` (never `loading`, never rejects, keeps the list on failure); `load()` and `reset()` bump a request counter, so a stale answer or one from another household never lands
- `web/src/components/LiveChip.vue` (new): the chip, used by `TodayView.vue`, `RoomsView.vue`, `RoomView.vue` and `ChoresView.vue`, outside each page's state branches
- Tests: rules test for rooms; listener, store, view specs (T1–T8); listener mocks in specs that mount `/rooms` signed in; the e2e smoke checks "Actualizat live" on Rooms through the real rules

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Results: API 263 passed; web 505 passed (62 files), no unhandled errors or Vue warnings; lint clean; build succeeds; e2e 1 passed.

Manual checks (emulators, API and web app running; two sessions of one household):

- Rooms: add or rename a room in one session; the other shows the card or the new name within about 1 s, with no spinner, and the chip reads "Actualizat live".
- Room page: rename a chore of the room, or delete the room (`cascade=true`), in the other session; the new title or "Camera nu a fost găsită" shows.
- All chores at `/chores?room=<id>&sort=title`: edit a chore of that room elsewhere; the row updates and the URL stays identical. A chore of another room does not appear.
- Today still shows "Actualizat live"; leaving Rooms for Settings leaves no chip and no console error.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-realtime-other-pages-1: `RoomView.vue` is 214 lines, past VUE-1's about 200; removed by moving the appliance chips and their menu into a component
- Review nits accepted as debt: F1 (two header comment lines in `firestore.rules` over about 100 characters), F2 (`LiveChip.vue` comment cites realtime-today's "(R8)")

## Follow-ups

- history-live: live History, with a "New entries" button or a first-page refetch
- In production, the updated `firestore.rules` must be deployed (KI-realtime-today-1); until then, all four pages show "Actualizări oprite"
