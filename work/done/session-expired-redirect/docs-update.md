---
task: session-expired-redirect
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/60
---

# Documentation update: session-expired-redirect

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Google sign-in feature row: the ended-session redirect with its notice; manual check 32 (two tabs, API 401) | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `auth.js` and `App.vue` rows extended, new `sessionExit.js` row, Sign-in flow paragraph, decision D204 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 61 done with PR #60 (moved from Follow-ups); intro range 34–61; no new follow-ups | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-session-expired-redirect-F1 (review nit F1) | `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-auth-web-google-4 closed; KI-session-expired-redirect-1, -2 added | `scope.md`, `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
