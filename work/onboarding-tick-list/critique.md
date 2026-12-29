---
task: onboarding-tick-list
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: onboarding-tick-list, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 to R9 each map to a step and a test (T4 to T11) |
| One logical increment; existing behavior keeps working | pass | Default path posts the same body; T8 and T12 pin it |
| Within the increment budget (files, lines, dependencies) | pass | About 230 lines, 4 production files, no dependency (budget 300 / 10) |
| Testable: essential tests mapped to requirements, commands given | fail | T1 cannot run as written (C1); T4 to T11 are fine |
| Concise: under about 200 lines, snippets only for critical parts | pass | 136 lines; one snippet, the critical one |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (about 120 lines), VUE-5, JS-8, TEST-5 are respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | Web only; the API route and `exclude` exist |
| No over-engineering | pass | One helper, one component; `countKept` reuses the posted `exclude` |
| Placeholders recorded, with what removes them | pass | None; the duplicated ID rules are named as a known cost |
| Snippets correct and secure | pass | `excludeOf` is correct for `classic` selection; appliance nodes always carry a `children` array |
| Risks identified | pass | Classic strategy, stale catalog, stale answer, ID drift |

Verified against the code: `buildRooms` and `buildChores` IDs, the template document shape (`roomType`, `chores`, `appliances: [{ appliance, chores }]`), `GET /templates/:templateId` returns it unchanged, `onboarding.retry`, the 4-form `onboarding.rooms` in `ro.json`, `catalog.chores` in the web locales, and that the store posts the body unchanged.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Tests, T1 | T1 has the web test import `api/src/catalog/build.js`. That file imports `validation/chores.js`, which imports `db/firestore.js`, which imports `firebase-admin` (app, auth, firestore, storage). The web Vitest run is `jsdom` and has no reason to load the Admin SDK, so the test is fragile or fails, and it ties the web package to the API's dependencies. | Pin the ID parity without importing `build.js`. For example, build the tree from the template document made from `api/src/catalog/catalog.json` (plain JSON, no SDK; `buildTemplateDocument` in `templates.js` has no imports) and assert the exact expected IDs for the house template (11 rooms, `bedroom`, `bedroom-2`, `kitchen--<choreKey>` for each catalog chore of the kitchen). State the chosen approach in the plan, with its path. |

## Suggestions

- Step 2 describes the count text twice (`customise.count` with params, and two plural parts). Pick one: a `count` message `{rooms}, {chores}` whose two parts are `t("...rooms", n)` and `t("...chores", n)`.
- Unticking every chore and appliance of a room makes `classic` show the room unticked, so the room is excluded. That is consistent with the tree; mention it in the developer's browser check.
- T12 should say which existing assertions on `get` calls need the by-path mock, so the edit stays small.

## Decision

changes-requested: run task-planning again to resolve C1.
