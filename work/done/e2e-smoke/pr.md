---
task: e2e-smoke
artifact: pr
branch: e2e-smoke
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/43
---

# test(e2e-smoke): add a Playwright smoke test of the main journey

## Summary

One command, `npm --prefix web run test:e2e`, runs a headless Chromium test of the main journey against the real web app, API and Firebase emulators: Google sign-in through the Auth emulator popup, a household from the "Garsonieră" template, a new chore, and its check-off on Today (kept after a reload). The emulators run in memory for project `demo-household-cleaning`, so neither `emulator-data/` nor the `.env` files are read or changed. No production code changes; the README "Usage" section follows in the doc-updates phase.

## Changes

- `web/package.json`, `web/package-lock.json`: dev dependency `@playwright/test` 1.65.2 (exact, since the Chromium build is tied to it); script `test:e2e`, which wraps `npx playwright test` in `firebase emulators:exec --only firestore,auth,storage` without `--import` or `--export-on-exit`.
- `web/playwright.config.js`: one Chromium project (`ro-RO`, `Europe/Bucharest`, trace kept on failure, `retries: 0`); two `webServer` entries with explicit environment: the API (`node src/catalog/seed.js && node src/server.js`, so `api/.env` is never loaded) and the Vite dev server with the emulator hosts (process env wins over `web/.env.local`). A port already in use fails the run instead of reusing a server.
- `web/e2e/smoke.spec.js`: the journey in one test, with a unique e-mail, name and chore title per run; waits for the emulator widget's scripts before adding an account and for Vuetify's delayed autofocus before filling the chore form. `TODO(TD-e2e-smoke-1)` marks the Internet dependency of the popup.
- `web/vite.config.js`: `server.warmup` of `src/views/*.vue`, so Vite finds the Vuetify components of lazy views at start instead of reloading the open page (development server only).
- `web/eslint.config.js`, `web/.gitignore`: Node globals for the config and `e2e/**`; Playwright output ignored. Vitest already excluded `e2e/**`.
- `docs/standards/testing.md` (TEST-1, by the user): Playwright allowed for `web/e2e/*.spec.js`.
- Size: no application code; about 170 lines of test tooling in 7 files; no runtime dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npx --prefix web playwright install chromium   # once
npm --prefix web run test:e2e
```

`test:e2e` needs Java 21, Internet access (TD-e2e-smoke-1) and free ports 3000, 5173, 8080, 9099 and 9199; disconnect a VPN client first (with Azure VPN connected, about 1 run in 35 lost a local connection). The test report ran 15 `test:e2e` runs, all passing in 12–15 s, including 5 with wrong values in `api/.env` and `web/.env.local` and an `emulator-data/` folder left unchanged; an API already on port 3000 or a listener on 9099 fails the run at once with a clear message; a failing spec gives a non-zero exit and frees the ports.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 2 | pass (API 207, web 249, lint clean, e2e 15 of 15; R8 checked in doc updates) |

## Tech debt

- TD-e2e-smoke-1: the popup sign-in needs the Internet (`apis.google.com`, unpkg, Google Fonts), against TEST-5; unavoidable while the test drives the real popup.

## Follow-ups

- e2e-ci: run the smoke test in a GitHub Actions workflow, if CI is added.
- The user may add an `e2e` row to the Commands table of `AGENTS.md`.
- Known issues for doc updates: a run that crosses midnight could fail at the reload; `test:e2e` hangs when port 3000 accepts TCP but never answers HTTP; the VPN note above.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnyWtfbmtBrf4LeQHCk
