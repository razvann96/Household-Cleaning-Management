---
task: digest-quiet-hours
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/46
---

# Documentation update: digest-quiet-hours

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Profile row: `quietHours` in `PATCH /api/me` (shape, `null` clears, `fields.quietHours`, no UI yet); digest row: the hold-back replaces "no quiet hours yet"; three `curl` examples (set, refuse, clear) | `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Rows for `routes/`, `db/users.js` (`CLEARABLE`, `pickQuietHours`), `validation/users.js` (`checkQuietHours`), `digest/digest.js` (`inQuietHours`, `isDigestDue` with `quietHours`), `digest/run.js`; `quietHours` in the User data model; the digest flow; decisions D164 (defer to the end of the window) and D165 (shape-only check) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | Item 46 done with PR #46; follow-up `notification-daily-cap` (v2); `daily-digest-ui` (item 47) already holds the quiet-hours fields | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-daily-digest-1 and TD-daily-digest-F1 resolved; review nits added as TD-digest-quiet-hours-F1 and TD-digest-quiet-hours-F2 | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-digest-quiet-hours-1: a window from before the digest time past midnight skips that day's digest | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/digest-quiet-hours/` in the same commit.
