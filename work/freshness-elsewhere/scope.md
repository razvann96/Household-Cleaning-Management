---
task: freshness-elsewhere
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: freshness-elsewhere
roadmap_item: new
---

# Scope: Freshness on the Room page and Today

## Goal

The member sees a room's freshness on its Room page and the whole home's freshness on Today, without opening Rooms (the follow-up of room-freshness-tiles, brief §10, v2).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `GET /api/households/:householdId/plan/today` returns `freshness: { percent, level }` over every scheduled chore of the household, by D223's formula | Given an overdue chore of importance 3 and an upcoming one of importance 1, when the plan is read, then `freshness` is `{ percent: 25, level: "attention" }`. |
| R2 | `freshness` is `null` when no chore of the household has a due day | Given a household whose chores are all unscheduled, when the plan is read, then `freshness` is `null`. |
| R3 | The away plan carries `freshness` too | Given a member away today, when the plan is read, then the response has `away` and the home's `freshness`. |
| R4 | Today shows one compact tinted line, "Home: N % · level", linking to Rooms, on every loaded plan (with chores, empty or away) | Given a loaded plan with `freshness` 72, when Today renders, then a line reads "Home: 72 % · Okay" with the warning tint, and its link opens `/rooms`. |
| R5 | No line on Today when `freshness` is `null` or the plan failed to load | Given `freshness: null`, when Today renders, then no home line is shown. |
| R6 | The line follows the plan: after Done, Undo or a live refresh it shows the new score without a page reload | Given the line reads 50 %, when the member records Done and the plan refreshes with 75 %, then the line reads 75 %. |
| R7 | The Room page shows the room's "N % · level" with its tint under the Rename and Delete buttons, or "No scheduled chores" | Given a room at 25 %, when its page loads, then under the buttons it reads "25 % · Needs attention" with the error tint; given a room without scheduled chores, it reads "No scheduled chores". |
| R8 | Every new text is in Romanian and English; the existing level tints and their contrast check are reused | Given the Romanian locale, when Today and the Room page render, then the home line and the room score are in Romanian. |

## Out of scope

- The "N rooms need attention" count on Today; the digest, export and push text (the digest ignores the new field).
- An API score for rooms; Rooms and the Room page keep computing in the browser (D223).
- A time-decay score (freshness-decay), trends, settings for thresholds or weights.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Home score in the today-plan response | no extra request; follows every plan refresh and live update | the formula also lives in the API (partly reverses D223) | chosen (the user's choice) |
| Today loads the chores list | reuses `freshness.js`, no API change | two more requests; the store's `load()` shows loading, so a silent reload is needed after Done | rejected |
| Load once per visit | simplest web change | stale after Done | rejected |
| Compact line linking to Rooms | small on the main page | no attention count | chosen |
| Reuse the full `HomeFreshness` sheet | same look as Rooms | needs a room count from the API; takes space above the plan | rejected |
| Hide on the away plan | fewer elements | the house keeps ageing while away | rejected (the user's choice) |
| Room score under the title buttons | seen first on the page | — | chosen (the user's choice) |
| Room score above the chores | next to the chores that drive it | lower on the page | rejected |

Sources:

- https://www.makeuseof.com/how-to-use-tody-app-for-tidying-up/ (Tody: per-room indicator lights on the home screen)
- https://apps.apple.com/us/app/-/id595339588 (Tody: "visualizes dirtiness" to motivate cleaning)
- https://sweepy.com/ (Sweepy: visual per-room cleanliness indicators)

## Constraints and assumptions

- `loadTodayPlan` (`api/src/todayPlan.js`) already reads every chore with its `due`; the score adds no Firestore read.
- The API scoring matches `web/src/freshness.js` exactly (same weights, rounding, thresholds); tests use the same cases as its spec.
- The Room page already loads the chores store; its score uses `freshnessOf(chores.byRoom(room.id))`.
- `TodayView.vue` (215 lines) and `RoomView.vue` (203) are past VUE-1: the new markup goes in components, the views grow by a few lines at most.
- The level tints are the global `.fresh-tint` / `.fresh-<level>` classes (`web/src/styles/utilities.css`), already in the contrast test.

## Impact

- Code areas touched: `api/src/todayPlan.js` (or a small `api/src/freshness.js`) and the plan route's tests; `TodayView.vue`, `RoomView.vue`, one or two small components, the Today and Rooms messages (ro, en).
- Blast radius: low; one additive response field and two display-only elements.
- Increment budget: fits (about 100–130 lines in 6–8 files, no new dependency).

## Split and placeholders

None.

## Follow-ups

- freshness-decay: unchanged (still only if wanted).

## Open questions

- None
