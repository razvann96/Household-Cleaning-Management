---
task: daily-digest
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/44
---

# Documentation update: daily-digest

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: new "Daily digest by web push" row; Profile and Settings rows no longer say the digest time is only stored. Configuration: `DIGEST_SCHEDULER` and the `VAPID_*` trio. Manual checks: the digest scheduler start-up checks and how to see a send | `scope.md`, `plan.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Components: "Push delivery". Modules: new `todayPlan.js`, `digest/digest.js`, `digest/run.js`; `server.js`, `config.js`, `db/users.js`, `routes/households.js` updated. Data model: `lastDigestDay` on User, new Push subscription entity. Main flow: the daily digest. Decisions D157 (Web Push, `web-push`), D158 (in-process minute timer), D159 (claim the day before the send), D160 (shared `loadTodayPlan`) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | Item 44 `daily-digest` done with PR #44; new planned items 45 `push-subscriptions-api`, 46 `digest-quiet-hours`, 47 `daily-digest-ui`; `ui-ux-polish` → 48, `deploy` → 49 (last), with the digest's sizing and index check; stage 10 range now 34–49 | `scope.md` (Follow-ups, roadmap order), `plan.md` (placeholders) |
| `docs/TECH_DEBT.md` | Added TD-daily-digest-1, -2, -3 and TD-daily-digest-F1 (review F1, accepted); none resolved | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | Added KI-daily-digest-1 (network push errors logged with an empty reason) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/daily-digest/` in the same commit.
