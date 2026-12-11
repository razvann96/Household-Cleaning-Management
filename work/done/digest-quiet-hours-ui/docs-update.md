---
task: digest-quiet-hours-ui
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/61
---

# Documentation update: digest-quiet-hours-ui

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings row: the preferences form sends only `timeBudget`; the "Daily digest" form (digest time, quiet hours, hint, own Save) in Notifications; manual check 20 covers the new form; check 26 names the moved field | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | new `digestSchedule.js` row; `memberPreferences.js` without the digest time; `DigestSettings.vue` / `DigestScheduleForm.vue` in components; store `profile.quietHours`; User data model and the digest-in-the-browser paragraph; decisions D205 (own form in Notifications, shown for any loaded profile) and D206 (non-blocking hint mirroring the API rule) | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | item 62 `digest-quiet-hours-ui` added as done with PR #61 (moved from the follow-ups); stage 10 range 34–62; no new follow-ups | `scope.md`, `plan.md` |
| `docs/TECH_DEBT.md` | TD-daily-digest-ui-1 resolved; TD-member-settings-ui-F1 updated (279 lines, digest-time field removed) | `tech-debt.md`, `review.md` (F1, F2 optional nits, not debt) |
| `docs/KNOWN_ISSUES.md` | unchanged: no known issues to record; KI-digest-quiet-hours-1 stays open (the form only warns) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/digest-quiet-hours-ui/` in the same commit.
