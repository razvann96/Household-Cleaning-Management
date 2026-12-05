---
task: appliances-write-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/14
---

# Documentation update: appliances-write-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new Features row for the appliance routes; Room page row: name, else the catalog translation; curl checks for appliances | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `build.js` (`buildNewAppliance`), `validation/rooms.js`, `db/households.js` (three appliance methods, `roomChores` fields), `routes/households.js` (routes, `router.param("type")`), `RoomView.vue`; data model (one appliance per type); D63 identity, D64 delete rule (DATA-8, plan step 7), D65 default chores and rename copies | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | item 14 done, with PR 14; no follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | resolved TD-rooms-chores-views-2, -F1 and TD-rooms-write-api-F1; note on TD-households-write-api-F1 (appliance chores); no new items (review F1 optional, not accepted as debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | no new items; KI-read-api-2 status names the appliance routes | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/appliances-write-api/` in the same commit.
