---
task: rooms-write-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/13
---

# Documentation update: rooms-write-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | feature row for the room create, rename and delete routes; curl manual checks for rooms | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `build.js`, validation, `db/households.js` and `routes/households.js` rows extended; Room entity (name rule, auto-IDs, cap); decisions D59 (409 or `?cascade=true`), D60 (default chores, any member), D61 (completions keep their room copy), D62 (`MAX_ROOMS` = 30) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 13 done (rooms only) with PR #13; new item 14 `appliances-write-api` (split), later items renumbered (15–36) | `scope.md` |
| `docs/TECH_DEBT.md` | TD-households-write-api-F2 resolved; TD-rooms-chores-views-2 and -F1 moved to `appliances-write-api`; TD-households-write-api-F1 noted as partly mitigated; TD-rooms-write-api-F1 added | `review.md`, `plan.md`, `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | KI-read-api-2 status: room routes maintain `choreCount` | `scope.md`, `test-report.md` (no new issues) |

## Proposed standards changes

- None

The task files move to `work/done/rooms-write-api/` in the same commit.
