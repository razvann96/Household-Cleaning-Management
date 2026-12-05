---
task: chores-write-api
artifact: critique
round: 2
plan_version: 3
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-write-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 and R6–R11 map to steps and T1–T9. The `fixed` part of R4, all of R5 and the fixed branch of R6 are moved to `chores-fixed-rules` (user decision, C1) and pinned by T8 |
| One logical increment; existing behavior keeps working | pass | `once` never reaches `firstDueAt` (a custom chore uses `startOfDay` directly); `nextDueAt` gains one branch; the room and appliance POSTs only gain a 409 at the cap |
| Within the increment budget (files, lines, dependencies) | pass | 5 production files, no dependency. My count, wrapped as in `appliances-write-api`: validation ~95, store ~95, routes ~85, build ~20, recurrence ~3, about 300. The plan's ~320 is within "about 300" |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T10 cover each requirement once plus the security and data error cases (cap, references, access, `dueOn` RangeError, `"constructor"`). T6 seeds 400 chores in one batch: the `seed` helper (`appliances-write.test.js:70`) uses one batch, under 500 writes. `kitchen` has 4 room chores and `fridge` 2 in the catalog, so both cap POSTs reach 409 |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~170 lines; snippets only for the recurrence check and the transaction |
| Follows `docs/standards/` (rule IDs) | pass | SEC-9 (body `roomId` through `ID_PATTERN`, `choreId` param, `Object.hasOwn`), API-5 (`collect`), DATA-3/5, JS-8 (`buildNewChore` gets `today` and `timezone`), TEST-4/8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order, D60 any member, D61 completions kept, D62 cap pattern (`select().limit()` in the transaction, as `createRoom`) |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | `TODO(TD-chores-write-api-1)` lists the dropped criteria and names `chores-fixed-rules`; PATCH → `chores-edit-api` |
| Snippets correct and secure | pass | `createChore`: every read before the first write; `size + 1 > 400` with `.limit(400)` refuses exactly at 400. `collect` keeps `null` defaults and skips an absent `dueOn`. A non-object `recurrence` falls through to the error. `deleteChore` counts the query (which still holds the chore) minus 1 and skips a missing room |
| Risks identified | pass | |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | | | |

Round 1, C1: resolved. The plan re-estimated each file with the calibration, moved R5 and the fixed branch with the user, and updated the Placeholders table, Interfaces and Tests to match.

## Suggestions

- `catalog.actions` is an array of `{ id }` objects (as `roomTypes` and `appliances`): build `ACTIONS` with `.map(({ id }) => id)`, as `APPLIANCE_TYPES` does.
- The estimate sits at the edge of the budget: reuse `checkChoice` for `applianceType`, `action` and `notify` (`null` allowed through the choices or the fallback) rather than separate checks.
- `scope.md` still lists `fixed` in the Goal, R4, R5 and R6. Say in `pr.md` and the roadmap update that these criteria move to `chores-fixed-rules`, so the task-testing phase does not test them.

## Decision

approved: development can start.
