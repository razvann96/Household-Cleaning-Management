---
task: e2e-smoke
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: e2e-smoke
roadmap_item: e2e-smoke
---

# Scope: End-to-end smoke test and usage instructions

## Goal

One command runs a browser test of the main journey (sign in, household, chore, check-off) against the real web app, API and emulators, and the README tells a new user how to use the app.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | One command runs the smoke test end to end without manual setup | Given `install` done and the Playwright Chromium browser installed, when `npm --prefix web run test:e2e` runs with nothing else started, then it starts the Firestore, Auth and Storage emulators, writes the catalog, starts the API and the web dev server, runs the test headless in Chromium, stops everything and exits 0 on success, non-zero on failure |
| R2 | The test signs in through the real Google button and the Auth emulator popup | Given the sign-in page, when the test presses the Google button and adds a new account (unique e-mail and name per run) in the emulator popup, then the app lands on `/onboarding` |
| R3 | The test creates a household from a template | Given Onboarding, when the test picks "Garsonieră" and presses "Creează locuința", then Rooms lists the template's 4 rooms |
| R4 | The test adds a chore | Given the household, when the test adds a chore with a unique title through the chore dialog, then the chore appears in the chores list |
| R5 | The test checks the chore off on Today | Given the new chore planned for today (its due day set to today in the dialog if it is not by default), when the test checks it off on Today, then Today shows it as done and a reload keeps it done |
| R6 | The test never touches development or real data | Given an `emulator-data/` folder and `api/.env`/`web/.env.local` with any values, when the test runs, then it uses the emulators of `demo-household-cleaning` in memory (no import, no export) and leaves `emulator-data/` unchanged |
| R7 | The e2e files pass lint and do not run in the unit suites | Given the new files, when `lint` and `test` run, then lint reports nothing and Vitest does not pick up the Playwright spec |
| R8 | The README has usage instructions | Given README.md, then a "Usage" section in English walks through the main flows (sign in, household and invites, rooms and appliances, chores, Today and check-off, history, settings) and the e2e command with its one-time browser install |

## Out of scope

- More than one journey, other browsers (Firefox, WebKit), mobile viewports, visual or accessibility checks.
- CI (there is no CI in the repository); running e2e inside the `test` command of `AGENTS.md`.
- A test-only sign-in hook or any production code change made only for the test.
- Deploying or testing against the real Firebase project (`deploy`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Playwright `@playwright/test` 1.65.2 in `web/` | create-vue's e2e choice, handles popups, `webServer` starts servers, headless | new dev tool; TEST-1 must allow it | chosen |
| Cypress 16.5.1 | popular, good runner UI | single-tab model makes `signInWithPopup` awkward; heavier | rejected |
| API-only journey in `node:test` | fits TEST-1, no browser | never exercises the Vue app: not end to end | rejected |
| Sign in by driving the emulator popup | real UI path, no test code in the app | depends on the emulator widget's markup | chosen |
| Test-only custom-token sign-in hook | fast, robust | production code that exists only for tests | rejected |
| Fresh account + onboarding journey | covers onboarding and chore creation, independent data per run | longer test | chosen |
| Seeded demo member journey | shorter | skips onboarding and chore creation, depends on `run seed` | rejected |

Sources:

- https://playwright.dev/docs/release-notes
- https://www.cypress.io/releases
- https://firebase.google.com/docs/emulator-suite/connect_auth
- https://firebase.google.com/docs/auth/web/google-signin
- https://gist.github.com/sureshjoshi/023fb5382d2c80d73d1ce5b15e74be6f
- https://nearform.com/insights/developing-a-playwright-firebase-plugin-to-enable-rapid-test-suite-authentication

## Constraints and assumptions

- TEST-1 allows only `node:test` and Vitest. The user amends `docs/standards/testing.md` (humans only) to allow Playwright for e2e before task-development.
- `@playwright/test` is a dev dependency of `web/`; no new runtime dependency. Chromium is installed once with `npx --prefix web playwright install chromium`.
- Emulators come from `firebase-tools` in `api/` (needs Java 21), project `demo-household-cleaning`, ports as in `firebase.json`; if they or ports 3000/5173 are already in use, the run fails with a clear message rather than reusing them (planning decides the mechanism).
- The test reads labels in Romanian (the default locale) and uses the unique e-mail and chore title per run, so repeated runs do not collide.
- The README section is written in phase 8 (task-doc-updates).

## Impact

- Code areas touched: `web/package.json` (dev dependency, `test:e2e` script), a Playwright config and one spec under `web/e2e/`, the Vitest and lint configs (exclude/include `e2e/`), possibly a small start script; `README.md` in phase 8.
- Blast radius: low; no production code changes, only tooling and tests.
- Increment budget: fits (no production code; config under ~100 lines, ≤ 6 files).

## Split and placeholders

Not needed.

## Follow-ups

- e2e-ci: run the smoke test in a GitHub Actions workflow, if CI is added.
- The user may add an `e2e` row to the Commands table of `AGENTS.md`.

## Open questions

- None
