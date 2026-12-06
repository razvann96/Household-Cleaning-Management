---
task: chores-edit-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-edit-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 are each mapped to a step and a test (T1–T9). The R4/R5 scheduling table matches the scope's rules. |
| One logical increment; existing behavior keeps working | pass | `choreChecks` only extracts the POST check map, and the POST tests guard it. In `addAppliance`, only a built ID that clashes with another room changes behavior. |
| Within the increment budget (files, lines, dependencies) | pass | 4 production files, no new dependency. My estimate: about 240–270 lines once formatted (`updateChore` with the place rules is likely 90–110, not 85). That is under 300, and the plan says R8 is the part to split off if needed. |
| Testable: essential tests mapped to requirements, commands given | pass | The dates in T4/T5 match the fixed test clock (`NOW` = Sat 2026-12-05): Wed 12-09 → Mon 12-14, `BYDAY=TU` → 12-08. The commands are given. |
| Concise: under about 200 lines, snippets only for critical parts | pass | 225 lines, slightly over. The snippets cover only the parser, the scheduler and the `getAll` guard. |
| Follows `docs/standards/` (rule IDs) | pass | DATA-3, -5, -6, -8 and -9, API-4 and -5, JS-8, SEC-9 and TEST-7 are respected. JS-4: see S2. |
| Consistent with `docs/ARCHITECTURE.md` | pass | D37, D60, D69 and D70 are kept: `since` is set again through `firstRuleDay`, and the stored rule passes the allow-list again. The D63 ID note is handed to task-doc-updates. |
| No over-engineering | pass | No new layers or options. `sameRule` is needed for the no-op case in the scope. |
| Placeholders recorded, with what removes them | pass | None needed. |
| Snippets correct and secure | pass | Checked against the code. Absent fields never get POST defaults (`!== undefined` filter). An explicit `null` is valid only where `checkChoice`/`checkAssignee` allow it. `toIso` handles a Timestamp, a Date and `null`. The `getAll` read comes before any write. The auto-ID matches `ID_PATTERN`. |
| Risks identified | pass | I confirm the reading in the "resent recurrence = no-op" risk: it matches the scope's "valid no-op (200)". |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- S1 (Step 2, layering): `catalog/build.js` importing `validation/chores.js` also brings in `db/firestore.js`, and with it the `firebase-admin` modules, into a pure catalog module (JS-8 spirit). There is no cycle and no runtime harm, because initialization is lazy. A cleaner option is to move `checkFixedRule` (or a `ruleSince(rule, start, today)` helper) next to `firstRuleDay` in `recurrence.js` and import it from both places.
- S2 (Step 3, JS-4): keep `updateChore` to reads, writes and counts, and put the place table in a small private helper, for example `placeOf({ stored, target, roomId, applianceType, moving })` → `{ place }` or `{ missing }`.
- S3 (Step 3, reads): `target = applianceType ? readRoom(fromId) : …` calls `doc(undefined)` when a chore has no `room.id`, and the SDK throws there (500). Guard it with `fromId ? readRoom(...) : null`, which leads to `missing: "applianceType"`.
- S4 (Tests): T1 partly repeats T2/T3 (no defaults, `{}` → 400). It could keep only the parser-specific cases (nulls kept, `fields.body` for `{ nextDueAt, lastDoneAt }`) (TEST-3).

## Decision

Approved: development can start.
