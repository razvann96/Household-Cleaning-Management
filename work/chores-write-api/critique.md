---
task: chores-write-api
artifact: critique
round: 1
plan_version: 2
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: chores-write-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11 each map to a step and a test. R5 is applied more narrowly than its wording: bare MONTHLY/YEARLY, month days 29–31 and monthly `BYMONTH` are refused. The plan declares this, R5's four examples still hold, and it follows SEC-9 with measured reasons. Accepted. |
| One logical increment; existing behavior keeps working | pass | `once` reaches no existing reader: `firstDueAt` is bypassed, the seed never makes it, and `ChoreRow.vue` already shows no text for non-elastic chores (tested in `ChoreRow.spec.js:31`). |
| Within the increment budget (files, lines, dependencies) | fail | 5 files, no dependency, but the line count is too low; see C1 |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T10 are mapped; the T3 dates (Mon 7 Dec, Fri 11 Dec from Sat 5 Dec) are correct |
| Concise: under about 200 lines, snippets only for critical parts | pass | 208 lines, acceptable; the snippets cover only the rule check, the first due day and the transaction |
| Follows `docs/standards/` (rule IDs) | pass | SEC-9 (body `roomId` through `ID_PATTERN`, rule allow-list, `Object.hasOwn`), API-3/4/5, DATA-3/5, JS-8 (pure `buildNewChore`), TEST-4/8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order, D55 first due days, D60 any member, D61 completions kept, the D62 cap pattern |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | fail | "none", while Size names a fallback that would drop part of R10; see C1 |
| Snippets correct and secure | pass | Reads come before writes in `createChore`. The cap arithmetic holds with `.limit(400)`. The `dueOn` check order is confirmed in Node: `2026-02-30` parses to 2 March and `2026-13-01` to NaN. `deleteChore` guards a missing room. |
| Risks identified | pass | |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Size; Placeholders and tech debt | The estimate is too low for the budget (`AGENTS.md`: about 300 production lines). The same kind of estimate missed badly in the last task: `appliances-write-api` planned about 160 lines and changed about 255 (`git diff --stat b64c1ee^1 b64c1ee`). There, the routes were planned at 45 lines and took 112, once Prettier wrapped the `res.status().json()` chains. This plan's parts are larger: the per-frequency rule table and value patterns, ten field checks with `dueOn`, two routes plus the `choreId` param and `withDue`, `createChore` and `deleteChore`, and the cap in two more transactions. Counted the same way, they come to about 380 lines (validation ~170, routes ~85, store ~90, build ~25, recurrence ~5). The "if it grows" fallback is not a budget plan. It also contradicts "Placeholders: none" and R10. | Re-estimate each file, counting wrapped lines and blank lines, calibrated against the appliances-write-api diff. If the total is over about 300, make the split in the plan now. Choose it with the user, because it drops confirmed scope. Options: room and appliance cap → follow-up; DELETE (R8) → `chores-edit-api`. Then list the dropped requirement, the `TODO(TD-chores-write-api-<n>)` placeholder and the task that removes it in the Placeholders table, and update Tests and Interfaces to match. |

## Suggestions

- `withDue(chore, today, timezone)`: name the second parameter `now`. In the POST handler, `today` is already the day key string, and passing it to `dueState` would throw a `RangeError` (a 500).
- The comment on `MAX_ROOMS` (`api/src/db/households.js:14`, "far below MAX_BATCH") becomes stale once `MAX_CHORES` exists. Update it in development; task-doc-updates updates the D62 rationale.
- Remove the "Changes since the previous version" section on the next version if it is not needed, to stay under about 200 lines.

## Decision

changes-requested: run task-planning again.
