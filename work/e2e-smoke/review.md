---
task: e2e-smoke
artifact: review
round: 2
plan_version: 1
reviewed_commit: f0fc730    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: e2e-smoke, round 2

## Reviewed

- `git diff main...f0fc730`: 15 files, +738 / -3 lines; this round: `af5b4dd`, `116b480` (`web/e2e/smoke.spec.js` only, +13 / -1) and the dev log
- build: ok; test: 456 passed (API 207, web 249 in 34 files, none from `e2e/`), 0 failed; lint: no problems
- `test:e2e` not rerun: the dev log records 60 of 60 passing runs on this code (rule 8); task-testing runs it

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–5 | `6167437` … `a4a1eea` | plan steps 1–5 | reviewed in round 1; unchanged |
| 6 | `af5b4dd` | test report F1a | conforms: `toBeFocused()` retries until Vuetify's delayed autofocus lands, so the next fill cannot be redirected; the value checks point a recurrence at the dialog; `exact: true` stops the substring match on `Gata: <title>` |
| 7 | `116b480` | test report F1b | conforms: the widget is served at `/emulator/auth/handler` (`firebase-tools` `handlers.js:185`) and its click handlers are attached by inline script after the blocking unpkg script (`widget_ui.js:201`, `:619`); `DOMContentLoaded` fires only after both, so the wait is correct and anchored past the popup's first blank document |
| 8 | none | test report F1c | no code change; cause traced to the machine's VPN client dropping loopback connections (60 of 60 passing with it off); `retries: 0` kept as planned. Accepted, see F4 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/e2e/smoke.spec.js:16` | The popup sign-in needs the Internet (`apis.google.com`, unpkg, Google Fonts) | TEST-5 | none now: accepted as debt (TD-e2e-smoke-1); task-doc-updates lists it in `docs/KNOWN_ISSUES.md` |
| F2 | nit | `web/eslint.config.js:15` | `blob-report/` is in `.gitignore` but not in `globalIgnores`; no effect with the `list` reporter | | none: accepted |
| F3 | nit | `web/e2e/smoke.spec.js:51` | A run that crosses midnight (Europe/Bucharest) between check-off and reload could fail | | none: accepted; task-doc-updates may list it with F1 |
| F4 | minor | `work/e2e-smoke/dev-log.md` (Notes for testing) | The VPN cause of F1c (about 1 run in 35 loses a local connection while a VPN client is connected) is known only from the dev log | | none in code: task-doc-updates puts the setup note in the README "Usage" section (R8) or `docs/KNOWN_ISSUES.md` |

## Previous findings

| ID | Status |
| --- | --- |
| F1 | still accepted as debt (TD-e2e-smoke-1), unchanged |
| F2 | still accepted, unchanged |
| F3 | still accepted, unchanged; the line moved from 51 to 60 |
| Test report F1a | fixed (`af5b4dd`) |
| Test report F1b | fixed (`116b480`), by analysis of the widget source; not seen in 170 runs |
| Test report F1c | not a code defect (increment 8); recorded as F4 |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-e2e-smoke-1, a limitation; no placeholders)
- Accepted as debt in this review: F1 (TD-e2e-smoke-1), F2, F3, F4

## Decision

Approved: no blockers or majors; continue with task-testing.
