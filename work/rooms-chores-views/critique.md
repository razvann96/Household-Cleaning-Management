---
task: rooms-chores-views
artifact: critique
round: 2
plan_version: 2
verdict: changes-requested
---

# Plan critique: rooms-chores-views, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 each map to a step and a test (T1–T8). |
| One logical increment; existing behavior keeps working | fail | `App.spec.js` is now adjusted (round-1 C1 resolved), but its `/rooms` tests depend on whether `web/.env.local` exists (see C1). |
| Within the increment budget (files, lines, dependencies) | pass | Unchanged estimate: about 285 production lines in 8 code files, plus 2 locale files, `.env.example` and a one-line comment change. No new dependency. The plan names the cuts. |
| Testable: essential tests mapped to requirements, commands given | fail | T1–T8 are essential and mapped; T9 is not reliable on the developer's machine (C1). |
| Concise: under about 200 lines, snippets only for critical parts | pass | About 150 lines of plan; two snippets. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2, 3, 4, 5, 6 and TEST-4, 7 applied; `error.message` never shown. |
| Consistent with `docs/ARCHITECTURE.md` | pass | D26, D28, D29 as in round 1. |
| No over-engineering | pass | The appliance string-or-object fallback stays small and is the named first cut. |
| Placeholders recorded, with what removes them | pass | `TD-rooms-chores-views-1` in code and table; the other two are recorded without a code ID. |
| Snippets correct and secure | pass | Step 1 verified against `households.js`: `timezone` is already in scope, the `?due=` filter keeps its 400, and the list is already sorted by `nextDueAt` (`households.test.js:130`), so "API's due order" is true. |
| Risks identified | pass | |

## Round-1 changes

| ID | Result |
| --- | --- |
| C1 (`App.spec.js` needs Pinia and an `ApiError`-keeping mock) | resolved: row 12, T9 and the Tests paragraph. |
| C2 (`idle` shown as loading; content only when loaded) | resolved: Step 5, and T5/T6 test the first render. |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Context (`App.spec.js` bullet), Tests T9 | The plan says that in `App.spec.js` "with no household ID the rooms store goes to `error` without calling `get`". That holds only while `web/.env.local` does not exist. Vitest merges `vite.config.js` (`vitest.config.js:6`) and Vite loads `.env.local` in every mode, including `test`. The plan's own manual check puts `VITE_DEMO_HOUSEHOLD_ID` in `web/.env.local`, and `*.local` is git-ignored, so the tests pass in CI and fail on the developer's machine. With the ID set, `get` is `vi.fn()` and, after `vi.resetAllMocks()`, returns `undefined` in the `/rooms` tests (navigation, language switch, aria-current). `rooms.value` becomes `undefined`, the state is `loaded`, and the view throws on `rooms.length`/`v-for`. The chores store does the same with `Promise.all` of two `undefined` values. An existing test would then fail for a reason unrelated to its requirement (TEST-7, TEST-4). | Make `App.spec.js` independent of the environment: say that it mocks `@/config.js` (`getHouseholdId: () => null`) or calls `vi.stubEnv("VITE_DEMO_HOUSEHOLD_ID", "")` before mounting, and fix the sentence in Context accordingly. Give `get` a default in that mock, `get: vi.fn().mockResolvedValue([])`, or say that stores treat a non-array answer as an `error`, so a bad answer never reaches the view. Prefer the first, which needs no production code. |

## Suggestions

- S1. T9 says "shell, navigation and the other routes still pass". Add the `.env.local` case to the manual check: run `npm --prefix web run test:unit -- --run` once with the variable set in `.env.local`, and record the result in `dev-log.md`.
- S2. In `RoomsView`, the `loading` branch (rooms `idle`/`loading`) comes before the chores state, which is good; say in one sentence that the chore count shows only when the chores store is `loaded`, so a chores request still pending shows no "0 chores" flash.

## Decision

changes-requested: run task-planning again (C1).
