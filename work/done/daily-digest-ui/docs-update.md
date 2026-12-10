---
task: daily-digest-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/47
---

# Documentation update: daily-digest-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | digest row no longer titled "API side"; Settings feature row: the Notifications section (switch, hint, messages, re-save, sign-out cleanup); digest row: the browser side and the worker; push row: sign-out deletes the subscription (KI-daily-digest-ui-2); quiet-hours UI now `digest-quiet-hours-ui`; Usage step 8; new web manual check 26; API digest check points to it | `scope.md`, `plan.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new modules `web/public/push-sw.js` and `web/src/push.js`; `vite.config.js` (`importScripts`), `auth.js` (`signOut`), `SettingsView.vue` and `DigestSettings.vue` updated; flow "The digest in the browser"; decisions D166–D169; `SettingsView.vue` now 263 lines | `plan.md`, `dev-log.md`, `scope.md` (options) |
| `docs/ROADMAP.md` | item 47 done with PR #47, description as delivered; follow-up `digest-quiet-hours-ui` added; `member-preferences-form` cites 263 lines | `plan.md` (placeholders), `pr.md` |
| `docs/TECH_DEBT.md` | TD-daily-digest-3 resolved; TD-daily-digest-ui-1 added (open); TD-member-settings-ui-F1 now 263 lines; review F1–F3 were optional nits, none accepted as debt | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-push-subscriptions-api-1 closed; KI-daily-digest-ui-1 (flaky API run), KI-daily-digest-ui-2 (sign-out with the API unreachable) added | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/daily-digest-ui/` in the same commit.
