---
task: e2e-ci
artifact: review
round: 1
plan_version: 1
reviewed_commit: 6a63d1a
verdict: approved
---

# Code review: e2e-ci, round 1

## Reviewed

- `git diff main...6a63d1a`: 7 files; production change is `.github/workflows/ci.yml` (+96) and `README.md` (+14 / -1); the rest are task files
- build: ok; test: API 0 failed, web 548 passed (62 files), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `0344a30` | 1-6. The workflow | conforms: triggers, `contents: read`, concurrency by ref, four parallel jobs, Node 22 with npm cache, Java 21 in `test` and `e2e`, `api` `npm ci` in `e2e` for `firebase-tools`, `--with-deps` Chromium, `if: failure()` upload, 15-minute limits, no retry |
| 2 | `8a56068` | 7. README | conforms: the job table matches the workflow; the Smoke test sentence is added |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `.github/workflows/ci.yml:22` | The Node setup block is repeated in four jobs; the plan chose this on purpose (Step 6) | | none |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (there are no placeholders)
- Accepted as debt in this review: F1 (accepted in the plan)

## Decision

approved: continue with task-testing. The workflow only runs on GitHub, so T2-T5 of the plan need the pushed branch and a PR.
