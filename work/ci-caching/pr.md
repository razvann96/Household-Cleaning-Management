---
task: ci-caching
artifact: pr
branch: ci-caching
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/91
---

# chore(ci): cache emulator jars and Playwright browsers

## Summary

CI runs download the Firebase emulator jars and the Playwright Chromium only when their version changes, so the `test` and `e2e` jobs start faster and depend less on the network. A cache miss behaves as before.

## Changes

- `.github/workflows/ci.yml`: `actions/cache@v6` for `~/.cache/firebase/emulators` in `test` and `e2e` (key from `api/package-lock.json`, with `restore-keys`); `actions/cache@v6` for `~/.cache/ms-playwright` in `e2e` (key from `web/package-lock.json`). `playwright install --with-deps chromium` is kept after the cache. Job IDs and names are unchanged.
- `README.md`: a paragraph in "Continuous integration" about the caches.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

The caching itself is observable only in GitHub Actions: the first run on this pull request is a cache miss; an empty commit gives the hit run ("Cache restored" in the `test` and `e2e` logs, no jar or Chromium download, all four jobs pass). Step times of both runs go in the test report.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pending: R1 to R4 need the CI runs of this pull request (local suite passes) |

## Tech debt

- None

## Follow-ups

- e2e-ci-speed: the `e2e` job still takes about 13 minutes; downloads are only a part of it.
