---
task: e2e-ci
artifact: scope
version: 1
status: confirmed
branch: e2e-ci
roadmap_item: e2e-ci
---

# Scope: Continuous integration with GitHub Actions

## Goal

Every pull request to `main`, and every push to `main`, is checked automatically: lint, build, unit tests and the Playwright smoke test run in GitHub Actions and show a pass or fail status.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | One workflow `.github/workflows/ci.yml` runs on `pull_request` to `main` and on `push` to `main` only | Given the file, when a branch is pushed without a PR, then no run starts; when a PR to `main` opens or `main` is pushed, then one run starts |
| R2 | A `lint` job runs the project's lint command (API and web) after `npm ci` in both parts | Given a lint error, when the workflow runs, then the `lint` job fails |
| R3 | A `build` job runs `npm --prefix web run build` | Given a build error in `web/`, when the workflow runs, then the `build` job fails |
| R4 | A `test` job runs the API tests (inside the Firestore, Auth and Storage emulators, with Java 21) and the web unit tests | Given a failing API or web test, when the workflow runs, then the `test` job fails |
| R5 | An `e2e` job runs `npm --prefix web run test:e2e` with Java 21 and Playwright's Chromium installed, with `timeout-minutes: 15` and no retry | Given the smoke journey breaks, when the workflow runs, then the `e2e` job fails; a hang ends at 15 minutes |
| R6 | Node 22 and the npm cache are set up from the lock files; the four jobs run in parallel; the workflow has `permissions: contents: read` and cancels an older run of the same ref | Given two pushes to one PR, when both run, then the older run is cancelled |
| R7 | The README documents the workflow, and the e2e job's trace folder is uploaded as an artifact on failure | Given a failed e2e run, when it ends, then `web/test-results/` is downloadable from the run |

## Out of scope

- Deploying (`deploy`), branch protection rules and required status checks (a GitHub setting, done by the user).
- Changing any test, `playwright.config.js` (`retries` stays 0) or application code.
- A status badge, Dependabot, caching of the Firebase emulator download and of Playwright browsers (can follow if runs are slow).
- Running on Windows or macOS, or on several Node versions.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| GitHub Actions, four parallel jobs | The repository is on GitHub; the course checks the GitHub history; one failing area is visible at once | Each job repeats `npm ci` | chosen |
| GitHub Actions, one sequential job | One install | Slower; a lint failure hides the test result | rejected |
| Azure Pipelines or another CI | None here | The code is on GitHub | rejected |
| One automatic e2e retry | Hides random failures | Hides real flakiness (KI-e2e-smoke-1, -3) and needs a CI-only config change | rejected (user's choice) |

Sources:

- https://github.com/actions/checkout (releases; latest major to be confirmed in planning, search suggested v6)
- https://github.com/actions/setup-node
- https://github.com/actions/setup-java
- https://playwright.dev/docs/ci

## Constraints and assumptions

- Node 22 (`api` needs `>=22`, `web` needs `^22.18.0 || >=24.12.0`), Java 21 for the emulators, `ubuntu-latest`.
- The smoke test needs Internet access (TD-e2e-smoke-1); GitHub-hosted runners have it. The VPN issue (KI-e2e-smoke-3) does not apply there.
- Ports 3000, 5173, 8080, 9099, 9199 are free on a fresh runner.
- The exact action versions are chosen and checked in planning.
- No secrets are needed: tests use the demo project and the emulators.

## Impact

- Code areas touched: new `.github/workflows/ci.yml`; `README.md` (a short CI section). No production code.
- Blast radius: low; it adds a check and changes no runtime behavior.
- Increment budget: fits (one workflow file, no runtime dependency).

## Follow-ups

- ci-caching: cache the Firebase emulator jars and Playwright browsers, if runs are slow.
- ci-required-checks: make the four jobs required on `main` (GitHub setting; documentation only).

## Open questions

- None
