---
task: ci-caching
artifact: test-report
round: 2
tested_commit: 699a386
verdict: pass            # pass | fail
---

# Test report: ci-caching, round 2

## Environment

- GitHub Actions, `ubuntu-latest`, pull request #91: miss run 52512541120 (commit `6b…` of the pull request head at 11:38) and hit run 52512935778 (empty commit `699a386`); local suite from round 1: Node v24.15.0, Java 21, Windows 11, in-memory emulators

## Automated tests

- Local suite (round 1, no code changed since): API 267 passed, 0 failed; web 548 passed, 0 failed; lint clean
- `git diff eff5512 HEAD -- . ':!work'` is empty: no code changed after the reviewed commit
- CI miss run: `lint`, `build`, `test`, `e2e` all success; hit run: all four success

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 (`api/test/main-ruleset.test.js`) | yes | pass (runs in the `test` job of both runs) |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | E1, E4: miss "Cache not found" + jar downloads; hit "Cache hit ... restored successfully" in `test` and `e2e`, no jar download | pass |
| R2 | E2, E4: hit run restores `playwright-Linux-22d1...` from `~/.cache/ms-playwright`; no Chromium/FFmpeg download | pass |
| R3 | E3: `playwright install --with-deps chromium` ran after the hit (11 s) and the smoke test passed | pass |
| R4 | E4: miss run passed all four jobs, T1 passed; job names unchanged | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Read the miss-run log of `test` and `e2e` | jars stored in `~/.cache/firebase/emulators` | Firebase warns about caching `/home/runner/.cache/firebase/emulators`; downloads cloud-firestore-emulator v1.22.0 and storage runtime v1.1.3 | pass |
| E2 | Read the browser cache step in both runs | Linux path `~/.cache/ms-playwright` | miss downloads to `/home/runner/.cache/ms-playwright/...`; hit restores the cache | pass |
| E3 | Read the browser step after the hit | install still runs, no download | step ran 11 s, 0 "downloading" lines in the hit run | pass |
| E4 | Compare the miss run and the hit run | "Cache restored" on run 2, all jobs pass, saving measured | as expected; see the table below | pass |

Measured step times (seconds, from the run API):

| Step | Miss | Hit |
| --- | --- | --- |
| `test`: jar cache restore | 1 (not found) | 2 |
| `test`: `npm --prefix api test` | 22 | 26 |
| `test`: whole job | 99 | 115 |
| `e2e`: cache steps (jars + browsers) | 0 + 0 | 2 + 3 |
| `e2e`: `playwright install --with-deps` | 18 | 11 |
| `e2e`: `test:e2e` | 25 | 18 |
| `e2e`: whole job | 90 | 60 |

The saving is small: about 7 s of browser download and a few seconds of jar download, against 5 s of cache restore. The whole-job difference (`e2e` -30 s, `test` +16 s) is mostly run-to-run noise. The `e2e` job takes about 1.5 minutes, not the 13 minutes the scope assumed. The main gain is less dependence on the Firebase and Playwright CDNs.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

All four requirements are met on a real miss run and hit run, so the verdict is `pass`. The measured saving is small, as the plan expected; keeping the caches is the planner's call and costs nothing. The `e2e-ci-speed` follow-up should note that `e2e` takes about 1.5 minutes.
