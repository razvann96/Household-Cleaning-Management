---
task: rooms-chores-views
artifact: critique
round: 3
plan_version: 3
verdict: approved
---

# Plan critique: rooms-chores-views, round 3

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 each map to a step and a test (T1–T8). |
| One logical increment; existing behavior keeps working | pass | `App.spec.js` is adjusted (Pinia, `ApiError`-keeping `http.js` mock, `@/config.js` mock returning `null`), so it no longer depends on `web/.env.local`. The API tests only gain one test: the existing ones check ids and single fields, never the whole chore object, so the new `due` field breaks none. |
| Within the increment budget (files, lines, dependencies) | pass | 9 code files (route, config, two stores, `ChoreRow`, two views, router, one-line `PlaceholderView` change), about 285–300 production lines; locale files and `.env.example` are data. No new dependency. The plan names its cuts. |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T9 are essential and mapped. The manual check now also runs the web tests once with the variable set in `.env.local`. |
| Concise: under about 200 lines, snippets only for critical parts | pass | About 175 lines; two snippets. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2, 3, 4, 5, 6 and TEST-3, 4, 7 applied; `error.message` never shown. |
| Consistent with `docs/ARCHITECTURE.md` | pass | D26, D28, D29 as before. |
| No over-engineering | pass | The appliance string-or-object fallback stays small and is the named first cut. |
| Placeholders recorded, with what removes them | pass | `TD-rooms-chores-views-1` in code and table; the other two are recorded without a code ID. |
| Snippets correct and secure | pass | Step 1: `dueState` already returns `null` for `null`, but `new Date(null)` is the epoch, so the plan's `nextDueAt === null` guard is needed and right; `timezone` is already in scope; the 400 for a bad `due` stays first. Step 3 imports `get` and `ApiError` from `api/http.js` (VUE-3); both exist. |
| Risks identified | pass | |

## Round-2 changes

| ID | Result |
| --- | --- |
| C1 (`App.spec.js` must not depend on `.env.local`) | resolved: row 12, T9, the Tests paragraph and the Context bullet say `@/config.js` is mocked with `getHouseholdId: () => null`; the store and view tests mock it too. A plain arrow function is not reset by `vi.resetAllMocks()`. |

## Required changes

None.

## Suggestions

- S1. `RoomView` title: "`room.name`, or `rooms.notFound.title` when missing" would flash the not-found heading while the rooms are still loading or after an error. Use `room.name` when found, `rooms.notFound.title` only when both stores are `loaded` and the room is missing, and `pages.rooms.title` otherwise. T6's loading assertion can then also check that the heading is not the not-found title.
- S2. Romanian plural for `rooms.card.appliances`/`chores`: with two forms vue-i18n picks the first only for 1, so "0 aparate" and "2 aparate" work; if a three-form string is wanted, give all three forms. No test needed.

## Decision

approved: development can start.
