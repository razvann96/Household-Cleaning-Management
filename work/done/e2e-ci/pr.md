---
task: e2e-ci
artifact: pr
branch: e2e-ci
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/88
---

# chore(e2e-ci): add GitHub Actions CI with lint, build, test and e2e jobs

## Summary

Every pull request to `main`, and every push to `main`, is now checked automatically in GitHub Actions: lint, build, unit tests and the Playwright smoke test run as four parallel jobs and show a pass or fail status. No production code changes.

## Changes

- `.github/workflows/ci.yml`: triggers on `pull_request` to `main` and `push` to `main`; `permissions: contents: read`; concurrency group that cancels an older run of the same ref; Node 22 with npm cache.
- Jobs `lint`, `build`, `test` (API tests in the emulators, Java 21, plus web unit tests) and `e2e` (Java 21, Playwright Chromium, `timeout-minutes: 15`, no retry); `e2e` uploads `web/test-results/` as an artifact on failure.
- `README.md`: a "Continuous integration" section and a pointer in the Smoke test section.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api run lint && npm --prefix web run lint
```

Locally the same commands pass (API 266 tests, web 548 tests, build, lint). The workflow itself is verified at file level only; this pull request's first run is the real check: four jobs `lint`, `build`, `test`, `e2e` start together and should be green.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- ci-caching: cache the Firebase emulator jars and Playwright browsers, if runs are slow.
- ci-required-checks: make the four jobs required on `main` (GitHub setting).
