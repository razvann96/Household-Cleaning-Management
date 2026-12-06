---
task: completions-undo
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/19
---

# Documentation update: completions-undo

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: new row "Undo a completion" (`DELETE .../completions/:completionId`); manual checks: two undo `curl` calls after the completion POSTs | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Modules: `completions.js` stores `applied`; store `deleteCompletion` and `sameInstant`; router DELETE route and `router.param("completionId")`. Data model: completion `applied`, stats lowered by an undo. Decision D78 (undo rules, access, minutes floor) | `scope.md`, `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 19 `completions-undo` done, PR 19; no new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-completions-api-F1 stays open, text notes the DELETE, line 513 → 523; new TD-completions-undo-F1 (review nit F1, accepted as debt) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | none (no known issues to record) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/completions-undo/` in the same commit.
