---
task: completions-undo
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: completions-undo, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 1/T1; R2 restore + T2; R3 compare + T3, T4; R4 `max(0, …)` + T2, T5; R5 `applied = {}` default + T5; R6 `chore?.exists` + T6; R7 param check, store `missing`, `requireMember` + T7 |
| One logical increment; existing behavior keeps working | pass | new route; the POST only gains an internal field, and `toCompletionRecord` (households.js:596) picks fields explicitly, so responses are unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~70–80 production lines in 3 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 6 new tests + 1 extended; every T maps to an R; commands from `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 143 lines; snippets only for the transaction writes, the comparison and the param check |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5 (one transaction, reads first), DATA-6 (only `applied` keys restored), API-9, SEC-9 (ID checked before any read), TEST-4, TEST-7. The read-then-`set` of stats departs from DATA-3's `increment()`; the scope chose it on purpose (never negative) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D61 (completions outlive chores → R6), D57 (re-anchor changes the values → no restore), D73 (ID `<choreId>--<day>`), D74 (`previous`) |
| No over-engineering | pass | one helper (`sameInstant`), no options or layers |
| Placeholders recorded, with what removes them | pass | none needed; TD-completions-api-F1 stays open with a reason |
| Snippets correct and secure | pass | checked: `slice(-10, -3)` gives `YYYY-MM`; `set` with `merge: true` merges the nested `minutes` map like the POST; a missing chore field reads as `undefined` → `null`; `chore.get` on a missing document is only reached through `exists`; `completionId` uniquely determines its chore (`slice(0, -12)`), so a `--` inside a chore ID causes no ambiguity |
| Risks identified | pass | value coincidence, concurrent undo, ID length |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | | none | |

## Suggestions

- Step 3: reuse the exported `isDay` from `api/src/validation/chores.js` instead of a second `DAY_PATTERN` in the router; it also rejects impossible dates such as `2026-13-40` (JS-4 reuse, one definition of a day key).
- Step 3 comment: D60 is about rooms; cite the scope's decision (any member, any age) and let task-doc-updates record it as a new decision, as the plan already says.
- Risks: the Admin SDK runs transactions with locks rather than optimistic retries; the outcome (the second undo sees the completion missing, 404) is the same, only the wording changes.

## Decision

Approved: development can start.
