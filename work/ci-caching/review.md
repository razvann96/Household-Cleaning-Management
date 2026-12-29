---
task: ci-caching
artifact: review
round: 1
plan_version: 1
reviewed_commit: eff5512
verdict: approved
---

# Code review: ci-caching, round 1

## Reviewed

- `git diff main...eff5512`: 7 files (2 outside `work/`), +288 / -0 lines; 16 in `ci.yml` and `README.md`
- build: none; test: API suite exits 0 (dev-log: 267 passed), web unit tests not affected; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `51fa008` | 1. Emulator jar cache in `test` | conforms: placed after the installs, before the emulators start; key and path as planned |
| 2 | `218b38d` | 1 (`e2e` copy), 2, 3. `e2e` caches | conforms: the browser cache has no `restore-keys`, `--with-deps` kept, job IDs and names untouched |
| 3 | `c87ab82` | 4. README | conforms: paths and keys match the workflow |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `.github/workflows/ci.yml:67` | The jar cache saves only on a job success. A failed `test` run does not save a new jar, which only costs one more download. | | none |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1 (nit, no action)

## Decision

Approved: the change matches the plan, no deviations, no security impact (no secrets in keys, no `fail-on-cache-miss`). The real cache paths and the saving are checked on the pull request in task-testing.
