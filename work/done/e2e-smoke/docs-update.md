---
task: e2e-smoke
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/43
---

# Documentation update: e2e-smoke

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | New "Usage" section (R8): sign in, household, invites (API only until `invites-ui`), rooms and appliances, chores, Today and check-off, history, settings; "Smoke test" subsection with the one-time Chromium install, `test:e2e`, its prerequisites (Java, Internet, free ports, VPN off) and the trace command. Features: a smoke-test row; the emulators row and the Java requirement name `test:e2e`; Test: the `test:e2e` line. R8 checked here against the routes and the `en` locale files | `scope.md`, `plan.md`, `dev-log.md`, `test-report.md`, `review.md` (F4) |
| `docs/ARCHITECTURE.md` | Web module rows `web/playwright.config.js` and `web/e2e/smoke.spec.js`; `web/vite.config.js` row: `server.warmup`; `firebase.json` row: `test:e2e` starts the emulators too; decisions D151 (Playwright), D152 (real emulator popup), D153 (in-memory `emulators:exec`, explicit server env, no reuse), D154 (`localhost:9099` for the web app), D155 (view warmup), D156 (`retries: 0`) | `scope.md`, `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 43 done with PR 43; follow-up `e2e-ci` added | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-e2e-smoke-1 (Internet dependency, also review F1), TD-e2e-smoke-F2 (`blob-report` not in ESLint ignores) and TD-e2e-smoke-F3 (midnight run) added; review F4 (VPN note) is closed by the README Usage note and KI-e2e-smoke-3, so it has no debt row | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-e2e-smoke-1 to 3 from the test report (seed-demo hang, silent hang on a non-HTTP port 3000, VPN loopback drops); KI-e2e-smoke-4 (Internet, review F1) and 5 (midnight run, review F3) | `test-report.md`, `review.md` |

## Proposed standards changes

- None. The scope's follow-up for the user: an `e2e` row (`npm --prefix web run test:e2e`) in the Commands table of `AGENTS.md`.

The task files move to `work/done/e2e-smoke/` in the same commit.
