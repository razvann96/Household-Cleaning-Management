---
task: vacation-mode
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: vacation-mode
roadmap_item: vacation-mode
---

# Scope: Vacation mode (per member, API)

## Goal

A member sets an away period (from–to days) in the profile. While they are away, their plan is empty and the chores assigned to them reach the other members as shared chores. After they return, the chores that fell due while they were away are spread over the next days instead of all arriving at once.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `PATCH /api/me` accepts `away: { from, to }` (day keys) or `away: null`, alone or with the other fields | Given a profile, when `away: { from: "2026-12-20", to: "2026-12-27" }` is sent, then 200 and `GET /api/me` returns it; `away: null` removes it |
| R2 | The period is validated: two real days, `to` ≥ `from`, at most 90 days long (`to − from + 1`), `to` not before yesterday (UTC; the profile has no time zone), `from` at most 365 days ahead, no extra keys | Given `to` before `from`, a 91-day period, an ended period or an extra key, when sent, then 400 with `fields.away` and nothing written |
| R3 | One period per user, for all their households; each household reads the days in its own time zone | Given a member of two households, when they set a period, then both households' plans apply it to their local day |
| R4 | On an away day (`from` ≤ today ≤ `to`), the member's own plan is empty | Given an away member, when they call `GET .../plan/today`, then 200 with empty `chores` and `later` and `away: { from, to }` |
| R5 | On an away day, the chores assigned to the away member appear in the other members' plans as shared chores | Given A away and a due chore assigned to A, when B calls the plan, then the chore is in B's `chores` or `later`; on a day outside A's period it is not |
| R6 | After the return, the member's assigned chores whose due day fell in `[from, to]` are spread over the next `k = min(7, period length)` days in due-day order (ties by chore ID): chore i of n enters the plan on day `to + 1 + floor(i × k / n)` | Given 4 such chores and a 2-day period, when the member calls the plan on `to + 1`, then only the first 2 are candidates, and on `to + 2` all 4 |
| R7 | Spread chores keep the normal ranking and time budget once visible; other chores (due before `from`, or after `to`) are unchanged | Given a chore overdue since before `from`, when the member returns, then it is a candidate on `to + 1` as usual |
| R8 | A period that ended more than `k` days ago changes nothing | Given `to` 10 days ago, when the plan is called, then it equals the plan without `away` |

## Out of scope

- The web UI (Settings away dates, Today away state): follow-up `vacation-mode-ui`.
- Pausing a whole household, a room or an appliance (v2 in the brief); several periods or a history of absences.
- Changing stored `nextDueAt` values: the chore lists and Room page badges still show "overdue" for chores that fell due during the absence.
- Notifications (`daily-digest`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Pause the whole household, owner only (the brief's MVP line) | One flag; simple | Doesn't help when one member is away (the user's case) | rejected (user's choice) |
| Per-member period in the profile | Reuses `PATCH /api/me` and its validation; one setting for all households | Each plan request also reads the assignees' profiles (≤ 10 members, one `getAll`) | chosen |
| Per-member period in the household's `members` map | Other members can see it without a profile read | A new route, a write per household | rejected |
| Shift stored due dates at resume | The lists show the real state | Dated periods resume without any request, so there is no moment to write; it also rewrites up to 400 chores | rejected |
| Spread computed in the plan (pure `plan.js`) | No writes; auto-resume comes for free; easy to test | The lists don't show the spread | chosen |
| Assigned chores wait for the return | No extra reads | The household falls behind while the member is away | rejected (user's choice: shown to others as shared) |

Sources:

- https://todoist.com/help/articles/turn-on-or-off-vacation-mode-in-todoist-pAQmRp (Todoist: vacation mode pauses goals and streaks only)
- https://intercom.help/habitify-app/en/articles/6178415-how-to-schedule-time-off-for-off-mode (Habitify: start and end dates, auto-resume after the end day)
- https://apps.apple.com/app/id1498897320 (Sweepy: no per-member pause; reviews ask for one)
- https://apps.apple.com/app/id6742746121 (Chore Chart for Family: vacation mode pauses tasks)

## Constraints and assumptions

- Day keys `YYYY-MM-DD`, checked like `dueOn` (`isDay`); days are compared with each household's `dayKey` (DATA-9).
- `buildPlan` stays pure (JS-8); the route reads the profiles of the other members that have assigned chores (only on a household with assigned chores).
- "Fell due in `[from, to]`" means the local day of the chore's stored `nextDueAt` is in that range at plan time.
- No new dependency; no data migration (`away` is optional and returned only when set, like `timeBudget`).

## Impact

- Code areas touched: `api/src/validation/users.js`, `api/src/db/users.js` (pick `away`, read several profiles), `api/src/plan.js`, `api/src/routes/households.js` (plan route); tests in `api/test/`.
- Blast radius: medium. The plan feeds the Today page, but without a stored `away`, plans are unchanged.
- Increment budget: fits (about 150 production lines, 4 files, no dependency).

## Split and placeholders

The API is this task; the web UI is follow-up `vacation-mode-ui` (user's choice). No placeholder is needed: without the UI, the period is set through `PATCH /api/me`.

## Follow-ups

- vacation-mode-ui: Away dates in Settings (set, clear) and an away state on Today with the return day.
- household-pause: Pause the whole household (the brief's MVP wording), if still wanted.

## Open questions

- None
