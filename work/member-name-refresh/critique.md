---
task: member-name-refresh
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: member-name-refresh, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R4 in Steps 1–2; T1 (R1, R3), T2 (R2), T3 (R4) |
| One logical increment; existing behavior keeps working | pass | new-profile branch unchanged; empty `householdIds` returns before `getAll` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 30 production lines in 2 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 3 new tests (TEST-3), own file and uids (TEST-4); commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 140 lines; snippets for the helper and the call site only |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1, DATA-5, DATA-8, TEST-4 |
| Consistent with `docs/ARCHITECTURE.md` | pass | join rule `name ?? email`; `memberIds` membership check as in `households.js:249` |
| No over-engineering | pass | one helper, no cap or options added |
| Placeholders recorded, with what removes them | pass | none; TD-auth-api-F1 closed by task-doc-updates |
| Snippets correct and secure | pass | `tx.getAll` before any write; `FieldPath("members", uid, "name")`; `snapshot.exists` guard; `householdRef` (`households.js:39`) and the `users.js` ↔ `households.js` cycle resolve at call time |
| Risks identified | pass | C1 resolved: unbounded `householdIds` read stated, with transaction limits and a follow-up |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1: C1 resolved (Context, Risks). Both suggestions adopted (T2, Step 1).

## Suggestions

- The scope's constraint "at most 10 households" is still wrong; task-doc-updates should not copy it into `docs/ARCHITECTURE.md`.

## Decision

approved: development can start.
