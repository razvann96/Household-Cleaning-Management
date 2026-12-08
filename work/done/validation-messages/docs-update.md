---
task: validation-messages
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/33
---

# Documentation update: validation-messages

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | feature row "Why a request failed"; manual check 21 (error reasons); checks 9, 14 and 19 quote the new texts (sign-in profile error, appliance 409, check-off save); check 17 and the new check quote the current "already recorded" sentence (was stale) | `scope.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | module `web/src/apiErrors.js`; `BaseState` `reason` prop; household store `errorStatus`; `SettingsView` 251 lines; decisions D113 (place sentence + status reason), D114 (hand-written form checks kept) | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | item 33 done with PR 33; follow-ups `validation-on-blur`, `session-expired-redirect`; `member-preferences-form` line count 251 | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-today-room-checkoff-F1 (236 / 216 lines) and TD-member-settings-ui-F1 (251 lines) updated, still open; TD-today-room-checkoff-F2 notes the file was touched without the fix; no new items (review accepted none) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-validation-messages-1: API down behind the dev proxy (502) shows the server reason, not the network one | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/validation-messages/` in the same commit.
