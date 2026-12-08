---
task: member-settings-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: 76864e1
verdict: approved
---

# Code review: member-settings-ui, round 1

## Reviewed

- `git diff main...76864e1`: 25 files, +1463 / -44 lines (20 code, test and config files; 5 task files)
- build: built (the existing chunk-size warning only); test: API 147 passed, 0 failed; web 188 passed, 0 failed (25 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `7441bf7` | 1. API validation | conforms; field errors win over `fields.body`; `null` is a field error; type check before the pattern (SEC-9) |
| 2 | `0c02333` | 2. Storage, 3. Route | conforms; `...req.user` then `locale`, only `locale` read from the body (SEC-2); the refresh branch never writes `locale`; see F2 |
| 3 | `e074a35` | 4. Pure helper | conforms; `checkForm` returns the errors object (recorded deviation, one caller); empty text refused before `Number("")` |
| 4 | `0f984da` | 5. Household store | conforms; `profile` set before `state = "loaded"`; `updateProfile` never touches `state` |
| 5 | `1eb9d7a` | 6. Settings page, 10. Translations | conforms; form filled on `loaded` only; `novalidate` and the two extra aria keys are justified; see F1, F3 |
| 6 | `9a4f554` | 7. Profile language at every sign-in | conforms; `flush: "sync"`, not immediate; T12 and T16 drive the real guard |
| 7 | `10ac866` | 8. Switcher | conforms; PATCH in the click handler only; `vitest.config.js` timeout is a justified test-only deviation |
| 8 | `15fcbe2` | 9. Sign-in | conforms; compensating sign-out unchanged |

Every plan step has an increment. Tests T1–T16 are present and check the requirements (R1–R11).

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/views/SettingsView.vue` | The page is 235 lines (template ~140, scoped CSS ~24), past the ~200-line limit. The overall budget overrun is recorded and was kept by the user on 2026-12-08 | VUE-1 | Accepted as debt: extract the preferences section into a `MemberPreferencesForm.vue` component in a later task |
| F2 | nit | `api/src/db/users.js:6-7` | The comment reads "timeBudget is optional and digestTime are optional" | — | Fix the wording when the file is next touched: "timeBudget and digestTime are optional" |
| F3 | nit | `web/src/views/SettingsView.vue` (`toggle`) | A day's minutes error stays on the disabled field after the day is switched off, until the next Save | — | Optional: clear `errors[day]` in `toggle` when the day is switched off |

No blocker or major finding. Security: identity only from the token (SEC-2), allow-list checks on `locale` and `digestTime` (SEC-9), no client write to Firestore (SEC-12). No debug output, dead code or unused files.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none introduced; `TODO(TD-web-layout-shell-2)` removed)
- Accepted as debt in this review: F1

## Decision

Approved: continue with task-testing. task-doc-updates records F1 in `docs/TECH_DEBT.md`.
