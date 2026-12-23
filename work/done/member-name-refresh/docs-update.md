---
task: member-name-refresh
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/80
---

# Documentation update: member-name-refresh

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | `PUT /api/me` row: also refreshes the member name in the caller's households | `scope.md` R1–R4 |
| `docs/ARCHITECTURE.md` | `users.js` and `households.js` rows (`refreshMemberNameInTransaction`), Household `members` note, decision D233 | `plan.md`, `pr.md` |
| `docs/ROADMAP.md` | item 81 added as done with the pull request; the follow-up row removed | `scope.md` (`roadmap_item: new`) |
| `docs/TECH_DEBT.md` | TD-auth-api-F1 marked resolved; no new items | `tech-debt.md` |
| `docs/KNOWN_ISSUES.md` | KI-member-name-refresh-1 (health-ready without metadata server), -2 (flaky web parallel run), -3 (one read per household at sign-in) | `test-report.md`, `review.md` F1 |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
