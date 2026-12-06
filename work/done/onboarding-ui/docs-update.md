---
task: onboarding-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/22
---

# Documentation update: onboarding-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new rows "Current household" and "Onboarding from a home template"; Rooms row reads the current household; Settings row gains "New household"; Onboarding among the protected pages; `VITE_DEMO_HOUSEHOLD_ID` row removed (an old line is ignored); Run: `seed:catalog` feeds onboarding, a new account lands there; manual check 9 without the variable, new check 12 (onboarding, profile error, 360 px) (R11) | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `App.vue` profile-error gate, router `/onboarding` and guard, `OnboardingView.vue` and Settings link, `household.js` store and `reset()` in rooms/chores, `post` in `http.js`; `config.js` row removed; main flow for the current household and onboarding; D83–D85, D34 marked replaced | `plan.md`, `dev-log.md`, `review.md` |
| `docs/ROADMAP.md` | item 22 done with PR 22, described as the first slice; follow-ups `onboarding-exclusions` (updated) and `onboarding-tick-list` (new) | `scope.md`, `plan.md` |
| `docs/TECH_DEBT.md` | TD-rooms-chores-views-1 resolved; nothing added (review F3 needs no change) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-onboarding-ui-1 (empty catalog, E18), KI-onboarding-ui-2 (older household hidden, scope); KI-chore-catalog-api-1 closed (sorted on the client) | `test-report.md`, `scope.md` |

## Proposed standards changes

- None

The task files move to `work/done/onboarding-ui/` in the same commit.
