---
task: daily-plan-api
artifact: scope
version: 1
status: confirmed
branch: daily-plan-api
roadmap_item: daily-plan-api
---

# Scope: Daily plan within the member's time budget

## Goal

A member sets a time budget per weekday and gets today's plan: the due chores that fit what is left of today's budget, most urgent first, so `today-ui` can show "you have 20 minutes, do these three".

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `PATCH /api/me` sets `timeBudget`, minutes per weekday `{ mon, tue, wed, thu, fri, sat, sun }`, each an integer 0–600, all seven required | Given a valid body, when PATCH is sent, then 200 returns the profile with that `timeBudget` and `GET /api/me` returns the same |
| R2 | An invalid `timeBudget` (missing day, extra key, non-integer, out of range, not an object) answers 400 with `fields.timeBudget` and writes nothing | Given `{ timeBudget: { mon: 700, … } }`, when PATCH is sent, then 400 with `fields.timeBudget` and the stored profile is unchanged |
| R3 | `PATCH /api/me` without a profile answers 404; unknown body fields are dropped; a body with no patchable field answers 400 `fields.body` | Given no `users/{uid}`, when PATCH is sent, then 404 and no document is created |
| R4 | `GET /api/households/:householdId/plan/today` (members only: 401, 404, 403 as the other household routes) answers `{ day, budget, used, left, chores, later }` | Given a member, when GET is sent, then 200 with `day` the household's local day key and every field present |
| R5 | Today's budget is the profile's `timeBudget` for the household's local weekday, else 30 minutes | Given a profile without `timeBudget`, when the plan is read, then `budget` is 30; given `sat: 90` on a Saturday in the household's zone, then `budget` is 90 |
| R6 | `used` is the sum of the caller's completion `minutes` whose `doneAt` falls on today in the household's zone; `left = max(0, budget − used)` | Given the caller recorded a 15-minute completion today and another member 20, when the plan is read with budget 30, then `used` 15 and `left` 15 |
| R7 | Candidates are chores due today or overdue (`due` from D29) whose `assignee` is the caller or `null` | Given chores assigned to another member, upcoming chores and never-due chores, when the plan is read, then none of them is in `chores` or `later` |
| R8 | A pure, tested function ranks candidates by priority = relative lateness × importance, relative lateness = (days late + 1) / period days; ties by more days late, then fewer minutes, then chore ID | Given two chores 3 days late with periods 7 and 30 and equal importance, when ranked, then the 7-day chore comes first |
| R9 | Period days: elastic `everyDays`; fixed `FREQ` (DAILY 1, WEEKLY 7, MONTHLY 30, YEARLY 365) × `INTERVAL` / number of `BYDAY` days when FREQ is WEEKLY with several, at least 1; once 7 | Given `FREQ=WEEKLY;BYDAY=MO,TH`, when the period is computed, then it is 3.5 |
| R10 | Packing walks the ranked list and puts each chore whose `minutes` fit in what is still left into `chores`, else into `later` (the rest keep ranked order) | Given `left` 20 and ranked chores of 15, 10 and 5 minutes, when packed, then `chores` holds the 15 and 5 minute chores and `later` the 10 minute one |
| R11 | Each chore in `chores` and `later` has the chores-list shape plus `due` and `priority`; internal fields never leave the API (API-9) | Given a plan, when read, then each entry has `id`, `title`, `room`, `minutes`, `importance`, `due`, `priority` and no `previous` or `applied` |

## Out of scope

- The Today page and the settings form (`today-ui`, `member-settings-ui`); available days beyond a 0 budget; weekly budgets.
- Planning for days other than today, recovery mode (spreading a backlog over days, v2), vacation mode.
- Dividing pool chores between members: a pool chore may appear in several members' plans until one completes it.
- Optimal (knapsack) packing; effort in the priority (only lateness × importance, as the brief says).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Budget via `PATCH /api/me` now | plan testable with real budgets; UI task only adds a form | one more route in this task | chosen |
| Budget read only, default 30 min | smaller | no way to set it until `member-settings-ui` | rejected |
| Subtract minutes done today | plan shrinks as the member works; refetch does not refill freed time | one completions query per plan | chosen |
| Full budget every request | no extra read | today-ui would get new chores after each check-off | rejected |
| Greedy by priority, skip and continue | simple, explainable, uses leftover minutes | not optimal for 0/1 knapsack | chosen |
| Greedy, stop at first misfit | strict priority | wastes budget | rejected |
| Knapsack by dynamic programming | maximal total priority | may drop the most urgent chore; harder to explain | rejected |
| Completions today by `doneAt` range, uid filtered in memory | single-field index, no `firestore.indexes.json` | reads other members' completions of the day (tens) | chosen |
| `by.uid ==` plus `doneAt` range query | reads only the caller's | needs a composite index | rejected |

Sources:

- https://courses.cs.cornell.edu/cs4820/2018fa/lectures/approx-onlinet.pdf (density greedy for knapsack, its worst case)
- https://www.cs.ucdavis.edu/~bai/ECS122A/Notes/Knapsack.pdf (greedy is not optimal for 0/1 knapsack)
- https://firebase.google.com/docs/firestore/query-data/index-overview (single-field vs composite indexes)
- https://firebase.google.com/docs/firestore/query-data/multiple-range-fields

## Constraints and assumptions

- Day boundaries and weekday in the household's `timezone` with `dates.js` (`dayKey`, `startOfDay`), no new dependency (D29).
- Chores read whole and filtered in memory (D28), at most 400 (D66); importance 1–3, minutes 1–240.
- Seed completions carry `doneAt` and `minutes` too, so they count in `used`; the seed writes no `timeBudget` (default applies).
- Validation by hand (D56); `PATCH` follows API-2 and the error format API-4.

## Impact

- Code areas touched: `api/src/plan.js` (new, pure), `api/src/validation/users.js` (new) or `validation/households.js`, `api/src/db/users.js` (`updateProfile`, `timeBudget` in `toProfile`), `api/src/routes/me.js`, `api/src/routes/households.js` (plan route), `api/src/db/households.js` (today's completions), `api/src/app.js` if the plan route needs the user store.
- Blast radius: low; new routes and one new profile field, existing routes unchanged except `GET /api/me` returning `timeBudget` when set.
- Increment budget: fits (about 200 production lines, 6–7 files, no new dependency).

## Split and placeholders

None.

## Follow-ups

- recovery-mode: spread a large backlog realistically over several days (brief v2).

## Open questions

- None
