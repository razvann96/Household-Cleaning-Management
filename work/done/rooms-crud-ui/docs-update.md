---
task: rooms-crud-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/23
---

# Documentation update: rooms-crud-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Rooms page: "Add room" dialog (type, prefilled name, check, errors); Room page: rename and delete with the chore count, cascade and the 409 retry, appliances still read-only; manual check 13 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `http.js` `patch`/`del`; rooms store `create`/`rename`/`remove`, chores store `renameRoom`/`dropRoom`; `RoomFormDialog`, `RoomDeleteDialog`; RoomsView/RoomView changes (`leaving`, dialogs outside the state branches); "Writes from the web app" flow replaces the planned line; decisions D86–D88 | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 23 done (rooms only, PR 23); follow-up `appliances-crud-ui` added as item 24 (split, as earlier splits); later items renumbered, intro ranges 1–28 / 29–41 | `scope.md` |
| `docs/TECH_DEBT.md` | no new items (`tech-debt.md` none, review accepted none); TD-rooms-chores-views-F2 location also names the new `delete.*` counts | `tech-debt.md`, `review.md`, `plan.md` (Risks) |
| `docs/KNOWN_ISSUES.md` | no change (test report: none to record) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/rooms-crud-ui/` in the same commit.
