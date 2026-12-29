---
task: ci-caching
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: ci-caching

## Increment 1: plan step 1. Emulator jar cache in `test`

- Commit: `203968e` chore(ci): cache emulator jars in the test job
- Changes: `.github/workflows/ci.yml`: `actions/cache@v6` for `~/.cache/firebase/emulators`, key from `api/package-lock.json`, with `restore-keys`; placed after `npm --prefix web ci`
- Decisions: the `e2e` copy of this step is in increment 2, with the browser cache, to keep the job's edit in one commit; commit type `chore` because GIT-2 has no `ci` type
- Tests: T1 (existing ruleset test) passes
- Review focus: step placement before the emulators start; key and path
- Deviation from the plan: none

## Increment 2: plan steps 2 and 3. `e2e` caches

- Commit: `218b38d` chore(ci): cache emulator jars and Playwright browsers in the e2e job
- Changes: `.github/workflows/ci.yml`: jar cache (same as in `test`) and `~/.cache/ms-playwright` cache keyed on `web/package-lock.json` without `restore-keys`, before the unchanged `playwright install --with-deps chromium`; job IDs and names untouched
- Decisions: none
- Tests: T1 still passes
- Review focus: `--with-deps` kept (R3); no `fail-on-cache-miss` (R4)
- Deviation from the plan: none

## Increment 3: plan step 4. README

- Commit: `c87ab82` docs(ci-caching): describe the CI caches in the README
- Changes: `README.md`: paragraph in "Continuous integration" about the caches
- Decisions: none
- Tests: none (documentation)
- Review focus: paths and keys match the workflow
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 267 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- R1-R3 can only be observed on the pull request: the first run is a miss; push an empty commit and read the `test`/`e2e` logs for "Cache restored", and check the real cache paths there.
- No Python `yaml` module locally; the workflow YAML was checked by reading it.
