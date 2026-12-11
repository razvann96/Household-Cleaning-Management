---
task: members-manage-api
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: members-manage-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 map to steps 1–5 and T1–T8 |
| One logical increment; existing behavior keeps working | pass | `updateHousehold` has one caller (`routes/households.js:209`), changed in step 5; name and time zone PATCH unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~120–150 lines in 4 production files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T7 covers the post-transfer 403 |
| Concise: under about 200 lines, snippets only for critical parts | pass | 170 lines; two snippets |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5: the transfer's owner check now runs on the snapshot (step 3.2) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order kept: `router.param("householdId", requireMember)` (`routes/households.js:112`) runs first, no param for `memberId` |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | checks before reads of chores/profile, reads before writes; FieldPaths for uids, as `addMemberInTransaction` (`db/households.js:54-68`) |
| Risks identified | pass | TOCTOU risk rewritten; `MAX_OWNED` and stale `assignee` recorded for task-doc-updates |

## Previous required changes

| ID | Status | Notes |
| --- | --- | --- |
| C1 | resolved | `updateHousehold(householdId, changes, by)`; `{ forbidden: true }` before the membership check; PATCH maps it to 403 |
| C2 | resolved | rewrap dropped; no line in `api/src/db/users.js` exceeds 106 characters; `dev-log.md` notes TD-digest-quiet-hours-F1 as fixed |

## Required changes

None.

## Suggestions

- Step 3.6 builds the response's `members` with swapped roles; copy `data.members` shallowly per entry (`{ ...members[id], role }`) so the snapshot data is not mutated.
- T8's `{ ownerId: <own uid> }` case: also assert the stored doc is unchanged, which proves the no-op writes nothing.

## Decision

approved: development can start.
