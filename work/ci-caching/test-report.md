---
task: ci-caching
artifact: test-report
round: 1
tested_commit: d615af5
verdict: pending         # pass | fail; R1-R3 not verified, see Decision
---

# Test report: ci-caching, round 1

## Environment

- Node v24.15.0, Java OpenJDK 21.0.13, Windows 11, Firestore/Auth/Storage emulators (local, in memory); GitHub Actions not reachable: branch not pushed, no pull request

## Automated tests

- Clean install (`npm ci` in api and web), then API suite: 267 passed, 0 failed, 0 skipped
- Web unit tests: 548 passed, 0 failed (62 files)
- Lint (api and web): no problems; build not needed (no web change)
- `git diff eff5512 HEAD -- . ':!work'` is empty: no code changed after the reviewed commit

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 (`api/test/main-ruleset.test.js`) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | E1 (path only); cache hit needs a CI run | not verified |
| R2 | E2 (workflow read only); cache hit needs a CI run | not verified |
| R3 | E3 (workflow read only); needs a CI run | not verified |
| R4 | T1, E3; the all-jobs-pass check needs a CI run | not verified |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | List `~/.cache/firebase/emulators` after the local emulator run | jars are stored there | Firestore, storage jars and `ui-v1.15.0` are in that folder | pass (path confirmed; Linux home is the same layout) |
| E2 | Read `ci.yml` browser cache step | path `~/.cache/ms-playwright`, key from `web/package-lock.json`, no `restore-keys` | as planned; local Windows Playwright path differs (`AppData/Local/ms-playwright`), so the Linux path is unconfirmed | pass (static) |
| E3 | Read `ci.yml`: `playwright install --with-deps chromium` after the cache; job IDs and names | step kept; IDs unchanged; no `fail-on-cache-miss` | as expected | pass (static) |
| E4 | Run the miss run and the hit run of the workflow on a pull request | "Cache restored" on run 2, no jar/Chromium download, all four jobs pass, saving measured | not run | not verified |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

No verdict yet: R1 to R4 can only be observed in GitHub Actions. Push the branch (task-gitops), let the first run be a miss, push an empty commit for the hit run, then rerun task-testing with the log lines and step times. No failures found so far.
