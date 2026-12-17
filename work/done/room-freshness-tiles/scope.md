---
task: room-freshness-tiles
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: room-freshness-tiles
roadmap_item: new
---

# Scope: Room freshness tiles

## Goal

On the Rooms page, the member sees how fresh each room and the whole home are (a score from 0 to 100 %, a level and a tinted card), so the rooms that need attention stand out at a glance (brief §10, "Scor de „prospețime” per cameră și pentru toată casa", v2).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A pure web helper scores a chore by its due state: upcoming 1, due today 0.5, overdue 0 | Given chores in each due state, when scored, then they give 1, 0.5 and 0. |
| R2 | A room's score is the importance-weighted average of its scheduled chores (weight = importance 1–3, missing → 2), rounded to a whole % | Given an overdue chore of importance 3 and an upcoming one of importance 1, when the room is scored, then it is 25 %. |
| R3 | Chores without a due day (`due` null) do not count; a room without scheduled chores has no score | Given a room whose chores are all unscheduled, when scored, then the result is "no score" and its card shows "No scheduled chores". |
| R4 | The level comes from the score: Fresh ≥ 80 %, Okay 50–79 %, Needs attention < 50 % | Given scores 80, 79, 50 and 49, when levelled, then they give Fresh, Okay, Okay and Needs attention. |
| R5 | Each room card shows its % and level as text and a light tint of the level's colour (success, warning, error) | Given a room at 25 %, when Rooms loads, then its card reads "25 % · Needs attention" and has the error tint. |
| R6 | A whole-home card above the room cards shows the home's score, level and how many rooms need attention | Given two rooms, one Fresh and one Needs attention, when Rooms loads, then the home card shows the home % (the weighted average over all scheduled chores), its level and "1 room needs attention". |
| R7 | No score, tint or home card until the chores are loaded; a chores error leaves the room cards as today | Given the chores request fails, when Rooms loads, then the rooms are listed without scores and without the home card. |
| R8 | Every text is in Romanian and English (Romanian plurals with "de"); the tints keep WCAG AA in all palettes, light and dark | Given each palette and mode, when the theme test runs, then the card text on each level tint reaches 4.5:1. |

## Out of scope

- An API field or route for the score; the digest, export, Today and Room pages are unchanged.
- A time-decay score, history of scores, trends or consistency (brief §10, other v2 items).
- Settings for the thresholds or the weights.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Due-state score, unweighted | simplest | a skipped important job counts like a minor one | rejected |
| Due-state score weighted by importance | important jobs matter more; data already loaded | slightly harder to explain | chosen (the user's choice) |
| Time decay (`lastDoneAt` → `nextDueAt`) | smooth daily drop | never-done chores have no start; fixed rules have uneven intervals | rejected |
| Score in the browser | no API change, no new request | other clients cannot reuse it | chosen |
| Score in the API | reusable by the digest or export | more code and tests, no current consumer | rejected |
| Tint + % + label on the card | colour never carries the meaning alone | needs an AA check of the tints | chosen |
| Progress bar / edge only | smaller change | weaker at a glance / no % | rejected |

Sources:

- https://www.makeuseof.com/how-to-use-tody-app-for-tidying-up/ (Tody: per-room indicator by how many tasks are due)
- https://sweepy.com/ (Sweepy: visual per-room cleanliness indicators)

## Constraints and assumptions

- The chores list already carries `due` (`overdue` | `today` | `upcoming` | null) and `importance` (1–3); `RoomsView.vue` already loads it.
- The existing overdue / due-today text and edge on the cards stay (ui-ux-polish).
- Colours from the theme's status roles (D173, D191); tint like the row cards (12 %).

## Impact

- Code areas touched: a new pure helper `web/src/freshness.js`, `RoomsView.vue` (likely a small `HomeFreshness.vue` card), the Romanian and English messages, the theme contrast test.
- Blast radius: low; one page, no data or API change.
- Increment budget: fits (about 120 lines in 4–5 files, no new dependency).

## Split and placeholders

None.

## Follow-ups

- freshness-decay: a time-decay score from `lastDoneAt` and the period, only if wanted.
- freshness-elsewhere: the room's score on the Room page and the home score on Today.

## Open questions

- None
