---
task: ci-caching
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Cache emulator jars and Playwright browsers in CI

## Summary

Add `actions/cache` steps to `.github/workflows/ci.yml`: the Firebase emulator jars in the `test` and `e2e` jobs, the Playwright browsers in the `e2e` job. Keys use the OS and a lock file hash, so a cache changes exactly when `firebase-tools` or Playwright does. `playwright install --with-deps chromium` stays, so the system libraries are installed after a hit. Only the workflow and one README note change; job IDs and names stay.

## Context

- `.github/workflows/ci.yml`: four jobs `lint`, `build`, `test`, `e2e` on `ubuntu-latest`; `test` and `e2e` start emulators through `firebase emulators:exec` (`api/package.json`, `web/package.json`); `e2e` runs `npx --prefix web playwright install --with-deps chromium`.
- `api/test/main-ruleset.test.js`: reads the job IDs from `ci.yml` with the regex `^ {2}<id>:$` after `jobs:`; new steps are indented deeper, so it is not affected.
- `README.md` "Continuous integration" (line ~161): describes the jobs; gets a short caching note.
- `actions/cache`: latest release v6.1.0 (checked with `gh api`), so `@v6`; the workflow already uses current majors (`checkout@v7`).
- Playwright's docs advise against caching browsers (restore time can match download time, and OS libraries are not cached). Accepted here by the scope because R3 keeps `--with-deps`; the measured saving decides in the test report whether the browser cache stays.
- Firebase CLI stores jars in `~/.cache/firebase/emulators`; Playwright in `~/.cache/ms-playwright` on Linux. Both paths are verified in the first CI log (scope assumption).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `.github/workflows/ci.yml` | modify | cache steps in `test` and `e2e` |
| 2 | `README.md` | modify | two sentences in "Continuous integration" about the caches |

## Steps

### Step 1. Emulator jar cache in `test` and `e2e`

Insert after the `npm --prefix web ci` step (before the tests start the emulators) in both jobs. Key on `api/package-lock.json` (R1):

```yaml
      - uses: actions/cache@v6
        with:
          path: ~/.cache/firebase/emulators
          key: firebase-emulators-${{ runner.os }}-${{ hashFiles('api/package-lock.json') }}
          restore-keys: firebase-emulators-${{ runner.os }}-
```

`restore-keys` lets a changed lock file start from the old jars (the CLI downloads only the missing ones); a miss falls through to a normal download (R4). No `fail-on-cache-miss`.

### Step 2. Browser cache in `e2e` (R2, R3)

Insert before the `playwright install` step. No `restore-keys`: a different Playwright version needs a different browser build, so a stale folder would only grow:

```yaml
      - uses: actions/cache@v6
        with:
          path: ~/.cache/ms-playwright
          key: playwright-${{ runner.os }}-${{ hashFiles('web/package-lock.json') }}
```

Leave `npx --prefix web playwright install --with-deps chromium` unchanged: after a hit it skips the download and still installs the apt libraries (R3).

### Step 3. Keep names and structure (R4)

Do not touch job IDs, `name:` fields, triggers, `concurrency` or timeouts. Run the ruleset test to confirm.

### Step 4. README

In "Continuous integration" add: the `test` and `e2e` jobs cache the emulator jars (`~/.cache/firebase/emulators`, key from `api/package-lock.json`) and `e2e` the Playwright browsers (`~/.cache/ms-playwright`, key from `web/package-lock.json`); a changed lock file or a miss downloads again and never fails the job.

## Interfaces and data

No application interface or data change. New CI dependency: `actions/cache@v6` (a GitHub Action, not a runtime dependency). Cache scope: per repository and branch; a pull request can read the caches of `main`.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/main-ruleset.test.js` | the ruleset's required checks still equal the job IDs of `ci.yml` | R4 | existing |

Checks without a test (run on the pull request, recorded in `test-report.md`):

| Check | How | Expected |
| --- | --- | --- |
| R1 | first run is a miss; push an empty commit and read the `test`/`e2e` logs | "Cache restored" for the jars; emulator start shows no download |
| R2, R3 | same second run, `e2e` log | "Cache restored" for `ms-playwright`; install step does not download Chromium but runs `apt`; smoke test passes |
| R4 | first (miss) run | all four jobs pass |
| Saving | compare step times of the miss and the hit run | numbers in the test report |

Commands: YAML syntax check `node -e "require('yaml')"` is not available, so use `python -c "import yaml,sys;yaml.safe_load(open('.github/workflows/ci.yml'))"` if Python exists, otherwise read the file once; `npm --prefix api test` (includes T1); `npm --prefix api run lint && npm --prefix web run lint`.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: 0 lines; about 14 changed lines in `.github/workflows/ci.yml` and 1 README paragraph; new runtime dependencies: none
- Increment budget: fits

## Risks

- Browser cache saves little or nothing (Playwright's advice): the install step still runs; measure in the report and drop the browser cache in `e2e-ci-speed` if it does not help.
- A path guess is wrong (jars or browsers land elsewhere): the first CI log shows the real path; fix it in development before the PR is final.
- The first run after merge is always a miss: expected, not a failure (R4).
- A corrupt restored cache: the key changes with the lock file; the user can delete the cache in the repository's Actions settings.
