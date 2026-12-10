---
task: push-subscriptions-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/45
---

# Documentation update: push-subscriptions-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new "Push subscriptions" feature row (key route, save, delete, allow-list, 10-device limit); Authentication row names `/api/push` and `/api/me/push-subscriptions`; daily digest row no longer says nothing stores subscriptions; `VAPID_*` row: the public key is served by the API; manual check with curl | `scope.md`, `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new rows `api/src/validation/push.js`, `api/src/routes/push.js`; `app.js`, `server.js`, `db/users.js` rows updated; push subscription data model (`createdAt`, hash ID, owner writes); main flow sentence; decisions D161 (host allow-list, SSRF), D162 (10 devices, oldest replaced), D163 (SHA-256 ID) | `scope.md` (options), `plan.md` |
| `docs/ROADMAP.md` | item 45 done with the pull request; item 47 (`daily-digest-ui`) names the delete on sign-out | `scope.md` (follow-ups), `pr.md` |
| `docs/TECH_DEBT.md` | TD-daily-digest-3: API side resolved, still open for `daily-digest-ui`; no new items (`tech-debt.md` empty, review F1 needs no change) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-push-subscriptions-api-1: shared device keeps one subscription per member | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/push-subscriptions-api/` in the same commit.
