---
task: freshness-elsewhere
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: freshness-elsewhere, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 by Steps 1–2 and T1–T5; R4–R6 by Step 4 and T6–T9; R7 by Step 5 and T10; R8 by the reused `rooms.freshness.*` keys, the new `homeLine` pair and the Romanian/English assertions. |
| One logical increment; existing behavior keeps working | pass | Additive response field. `plan.test.js` deep-equals `buildPlan` output, which stays unchanged; `plan-api`/`plan-away-api` assert fields one by one; `digest/run.js` reads only `plan.chores`; `planOf` in `TodayView.spec.js` has no `freshness`, so the line stays hidden. |
| Within the increment budget (files, lines, dependencies) | pass | Own estimate: about 90–100 production lines in 8 files, no dependency. |
| Testable: essential tests mapped to requirements, commands given | pass | Every requirement has a test. Expected values check out: the shared seed is 4 / 10 = 40 % (attention); the away RO seed is two importance-2 chores due today = 50 % (okay). |
| Concise: under about 200 lines, snippets only for critical parts | pass | About 140 lines; the snippets cover only the return wrapper and the label. |
| Follows `docs/standards/` (rule IDs) | pass | JS-8 (pure helper), VUE-1 (views grow by an import and a tag), VUE-5 (all text in i18n with key parity), VUE-6 (44 px link), TEST-4 (own household IDs), API-8 (camelCase field). |
| Consistent with `docs/ARCHITECTURE.md` | pass | The partial reversal of D223 was the user's choice in scope; the plan hands the amendment to task-doc-updates. |
| No over-engineering | pass | One small component shared by both pages; no options beyond `home`. |
| Placeholders recorded, with what removes them | pass | None needed. |
| Snippets correct and secure | pass | `dated` holds `due` from `withDue`, the same values `GET /chores` returns; `freshnessOf` reads only `due` and `importance`. Placing the line before `TodayAway` keeps the `v-if`/`v-else-if` chain intact. No new input and no auth change. |
| Risks identified | pass | Formula drift, a stale score after a failed refresh, and brief Rooms/Today disagreement. |

## Required changes

None.

## Suggestions

- Risks says "both module headers point at each other", but `web/src/freshness.js` is not in the Files table. Add its one-line header note during development (9 files, still in budget), or rely only on the API header.
- T3's new second household and T4's third household repeat T1/T2 over HTTP. The 40 % assertion on the shared seed already proves the end-to-end path (TEST-3). Keep them only if matching the scope's 25 % and `null` criteria over HTTP word for word is worth the extra seeding.
- "Casa: 72 %" reads fine. "Acasă: 72 %" would also work; take whichever wording the user prefers.

## Decision

Approved: development can start.
