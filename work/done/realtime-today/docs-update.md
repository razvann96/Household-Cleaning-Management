---
task: realtime-today
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/36
---

# Documentation update: realtime-today

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | rules feature row rewritten (members read chores and completions); new "Live Today page" feature row; `VITE_FIRESTORE_EMULATOR_HOST` configuration row; manual check 24 (live Today); member and non-member REST checks under "Security rules" | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | overview and Database component note the read-only browser listeners; `firestore.rules`, `firebase.js`, plan store and `TodayView` rows updated; new `householdListener.js` and `livePlan.js` rows; "live Today page" main flow; decisions D121–D125 | `plan.md`, `dev-log.md`, `review.md` |
| `docs/ROADMAP.md` | item 36 done with PR #36; follow-ups `realtime-other-pages` and `today-header-component` | `scope.md`, `review.md` |
| `docs/TECH_DEBT.md` | TD-realtime-today-F2 (`TodayView.vue` 229 lines), TD-realtime-today-F3 (dev-only audit findings); TD-today-room-checkoff-F1 notes the new size | `review.md` (F2, F3); `tech-debt.md` had no items |
| `docs/KNOWN_ISSUES.md` | KI-realtime-today-1 (rules not deployed, from review F4) to -5 (test report); KI-firestore-connection-3 notes 19 audit findings | `test-report.md`, `review.md` |

## Proposed standards changes

- None

The task files move to `work/done/realtime-today/` in the same commit.
