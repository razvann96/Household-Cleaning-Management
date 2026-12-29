---
task: ci-caching
artifact: scope
version: 1
status: confirmed
branch: ci-caching
roadmap_item: ci-caching
---

# Scope: Cache emulator jars and Playwright browsers in CI

## Goal

CI runs download the Firebase emulator jars and the Playwright Chromium only when their version changes, so the `test` and `e2e` jobs start faster and depend less on the network.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The `test` and `e2e` jobs cache `~/.cache/firebase/emulators`, keyed by the OS and `api/package-lock.json` (the `firebase-tools` version) | Given a second run with an unchanged lock file, when the emulators start, then the log shows a cache hit and no jar download |
| R2 | The `e2e` job caches `~/.cache/ms-playwright`, keyed by the OS and `web/package-lock.json` (the Playwright version) | Given a second run with an unchanged lock file, when the browser step runs, then Chromium is not downloaded again |
| R3 | `playwright install --with-deps chromium` still runs after a browser cache hit, so the system libraries are present | Given a cache hit, when the e2e job runs, then the smoke test still passes |
| R4 | A changed lock file or a cache miss never fails a job; the job IDs and the `ci.yml` check names do not change | Given a cache miss, when the workflow runs, then all four jobs pass and the ruleset test still passes |

## Out of scope

- Other speed-ups of the `e2e` job (parallelism, fewer browsers): follow-up `e2e-ci-speed`.
- Caching `node_modules` (`setup-node` already caches the npm download cache) or the Java setup.
- Production code, tests, new dependencies and changes to `.github/rulesets/main.json`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `actions/cache` on the two directories, keyed by lock file hashes | Official, no new tool; the key changes exactly when the version does | Two more steps per job; the first run after a change is a miss | chosen |
| Run the emulators from a Docker image | Fixed tool set | New image to maintain, slower start | rejected |
| Cache `node_modules` as well | Skips `npm ci` | `npm ci` deletes it; little gain over the npm cache | rejected |

Sources:

- https://github.com/actions/cache (current major to be checked by the planner)
- https://playwright.dev/docs/ci#caching-browsers (Playwright advises against caching browsers; the planner weighs it, R3 keeps the OS libraries installed)

## Constraints and assumptions

- Runner: `ubuntu-latest`; the Firebase CLI stores emulator jars in `~/.cache/firebase/emulators` and Playwright stores browsers in `~/.cache/ms-playwright` (to be verified in a CI log).
- Caches are per repository and branch scope, written by the first run on a pull request; no secrets are involved.
- The saving is measured by comparing the step times of a miss run and a hit run in the pull request; the numbers go in the test report.

## Impact

- Code areas touched: `.github/workflows/ci.yml`; `README.md` or `docs/` only if a CI note exists.
- Blast radius: low (CI only; a cache miss behaves as today).
- Increment budget: fits.

## Split and placeholders

Not needed.

## Follow-ups

- e2e-ci-speed: the `e2e` job still takes about 13 minutes; the browser and jar downloads are only a part of it.

## Open questions

- None
