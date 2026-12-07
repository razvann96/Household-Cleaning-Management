---
task: appliances-crud-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: 79e6d69    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: appliances-crud-ui, round 1

## Reviewed

- `git diff main...79e6d69`: 13 files, +918 / -7 lines (production code: 6 files, +270 / -6, translations included; within budget)
- build: built (the existing chunk-size warning only); test: API 143 passed, 0 failed; web 104 passed, 0 failed (18 files); lint: no problems (API and web: oxlint, ESLint, Prettier)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `949a78b` | 1. Chores store | conforms; matches on room ID and type |
| 2 | `dd4855c` | 2. Rooms store | conforms; `replaceRoom` also used by `rename`; nothing changes before the request resolves (R7); T1, T2 |
| 3 | `c3efbfd` | 3. ApplianceFormDialog.vue | conforms; 153 lines (VUE-1); `pending` guard, trimmed 1–60 check equal to `checkName`, `fields.name` → translated key (VUE-5, VUE-7); see F1 |
| 4 | `2b8def8` | 5. Translations | conforms; same keys in ro and en; order swap with step 4 justified |
| 5 | `0e432d0` | 4. RoomView | conforms; 180 lines, no split needed; dialog outside the state branches as planned; 44 px chip, button and menu item (VUE-6); T3–T9 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/stores/rooms.js:61`, `web/src/components/ApplianceFormDialog.vue:31` | After a successful add, `replaceRoom` runs before `await chores.load()`; `freeTypes` drops the picked type, so the still-open select has no item for its value and shows the raw key (`dishwasher`) for the length of the chores request (dev-log, Notes for testing) | VUE-5 | Keep the picked type's item while the dialog is open, e.g. snapshot `types` when the dialog opens |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none planned, none found)
- Accepted as debt in this review: F1

## Decision

Approved: continue with task-testing. Check the F1 flash and the chip menu by keyboard there. F1 is accepted as debt, so task-doc-updates records it.
