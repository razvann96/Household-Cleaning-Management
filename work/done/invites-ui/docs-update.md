---
task: invites-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/50
---

# Documentation update: invites-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings row: the "Invite people" section; new feature row "Join page"; sign-in and current-household rows name the join page and `meta.withoutHousehold`; Usage step 3 now describes the invite screens instead of the API-only join | `scope.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | router (`/join/:token`, `meta.withoutHousehold`), views (`JoinView.vue`), stores (`household.join`, new `invites.js`), components (`InviteLinks.vue`, `NewInviteLink.vue`) rows; the invites flow; decisions D176 (route meta flag), D177 (append without reorder), D178 (Copy + Web Share, URL once), D179 (join page's own 404/410/409 messages) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | invites-ui added as item 50, done with PR #50 (`deploy` now 51); follow-up `invites-ui` removed; follow-up `invites-qr` added; `household-switcher` also covers "Open Today" for another household | `scope.md`, `plan.md`, `pr.md` |
| `docs/TECH_DEBT.md` | no change: no open items; review F1 and F2 are nits, not accepted as debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-invites-ui-1 (one flaky API suite run, as KI-pwa-install-2); KI-onboarding-ui-2 notes that a member opening a link lands on their current household | `test-report.md`, `plan.md` |

## Proposed standards changes

- None

The task files move to `work/done/invites-ui/` in the same commit.
