---
task: chores-fixed-rules
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/16
---

# Documentation update: chores-fixed-rules

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Chores row: the fixed-rule allow-list, `recurrence.since`, the 730-day 400; manual checks: a fixed `INTERVAL=2` chore (201) and a refused `COUNT` rule replace the placeholder 400 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `validation/` row (`rrule.js`, `parseRule`), `recurrence.js` row (`since`, `firstRuleDay`), `build.js` row (`nextDueAt` from `since`), Chore model (`since?`); D68 points to the fix; new D69 (allow-list) and D70 (`since` anchor, bounded search) | `scope.md`, `pr.md` |
| `docs/ROADMAP.md` | Item 16 done with PR #16; follow-ups added to item 17 (recompute `since`) and item 18 (bound the next-day search, completing before `since`) | `scope.md`, `pr.md`, `review.md` F1 |
| `docs/TECH_DEBT.md` | TD-chores-write-api-1 resolved; added TD-chores-fixed-rules-F1 (open, `completions-api`) and -F2 (accepted) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | Added KI-chores-fixed-rules-1 (stale README and tech-debt text), closed by this update | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/chores-fixed-rules/` in the same commit.
