---
task: e2e-ci
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Continuous integration with GitHub Actions

## Summary

One workflow, `.github/workflows/ci.yml`, runs on every pull request to `main` and every push to `main`. It has four parallel jobs: `lint`, `build`, `test` and `e2e`. Each job installs from the lock files with Node 22 and the npm cache. `test` and `e2e` also install Java 21 for the Firebase emulators, and `e2e` installs Playwright's Chromium and uploads `web/test-results/` when it fails. The README gets a short CI section. No production code, test or config changes.

## Context

- `AGENTS.md` (Commands): the commands to run are `npm --prefix api ci && npm --prefix web ci`, `npm --prefix web run build`, `npm --prefix api test && npm --prefix web run test:unit -- --run`, the two lint commands and `npm --prefix web run test:e2e`. Nothing is new.
- `api/package.json`: `test` runs `firebase emulators:exec` (the `firebase-tools` dev dependency, so `api` needs `npm ci` in every job that starts emulators, including `e2e`: `web`'s `test:e2e` calls `npm --prefix ../api exec -- firebase`).
- `web/playwright.config.js`: `retries: 0`, starts the API and Vite itself, `reuseExistingServer: false`. Traces go to `web/test-results/` (already in `web/.gitignore`).
- No `api/.env` or `web/.env.local` exists in a fresh checkout. Tests, build and lint already run without them, so no secrets are needed.
- Action versions, checked with `gh api repos/<action>/releases/latest` on 2026-12-28:

| Action | Major |
| --- | --- |
| `actions/checkout` | `v7` (v7.0.1) |
| `actions/setup-node` | `v7` (v7.2.0) |
| `actions/setup-java` | `v6` (v6.3.0) |
| `actions/upload-artifact` | `v7` (v7.0.2) |

The scope's "search suggested v6" for checkout was out of date; the plan uses `v7`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `.github/workflows/ci.yml` | create | The workflow: triggers, concurrency, permissions and the four jobs |
| 2 | `README.md` | modify | A "Continuous integration" section under Test, and a pointer in the Smoke test section |

## Steps

### Step 1. The workflow header (R1, R6)

Triggers `pull_request` and `push`, both limited to `branches: [main]`. A push to another branch without a PR starts nothing. Least-privilege permissions and one concurrency group per workflow and ref, cancelling older runs:

```yaml
name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

The `concurrency` group uses `github.ref`, which is `refs/pull/<n>/merge` for a PR and `refs/heads/main` for a push, so a push to `main` never cancels a PR run.

### Step 2. The `lint` job (R2)

`runs-on: ubuntu-latest`, `timeout-minutes: 10`. Steps: checkout, `setup-node` (`node-version: 22`, `cache: npm`, `cache-dependency-path` listing both lock files), `npm --prefix api ci`, `npm --prefix web ci`, then the lint command of `AGENTS.md` as two steps, `npm --prefix api run lint` and `npm --prefix web run lint`, so the log shows which part failed.

### Step 3. The `build` job (R3)

The same checkout and Node setup, then `npm --prefix web ci` (only `web`) and `npm --prefix web run build`. Same timeout (10 minutes).

### Step 4. The `test` job (R4)

Checkout, `setup-node`, then `actions/setup-java` with `distribution: temurin` and `java-version: "21"` (the emulators need a JDK). Then `npm --prefix api ci`, `npm --prefix web ci`, `npm --prefix api test` and `npm --prefix web run test:unit -- --run` as two steps. `timeout-minutes: 15`.

### Step 5. The `e2e` job (R5, R7)

Checkout, `setup-node`, `setup-java` (as in Step 4), `npm --prefix api ci` (for `firebase-tools`), `npm --prefix web ci`, then the browser, the test and the failure upload:

```yaml
      - run: npx --prefix web playwright install --with-deps chromium
      - run: npm --prefix web run test:e2e
      - if: failure()
        uses: actions/upload-artifact@v7
        with:
          name: e2e-test-results
          path: web/test-results/
          if-no-files-found: ignore
          retention-days: 7
```

`timeout-minutes: 15` on the job; no retry anywhere (`retries: 0` stays in the config). `--with-deps` installs the system libraries on the Ubuntu runner (a sudo step the runner allows). The upload runs on `if: failure()`: a failed test leaves a trace (`trace: "retain-on-failure"`). A job timeout counts as a cancellation, so no upload then; Playwright's own 120 s test timeout ends a hung test long before the 15 minutes, so a trace exists in that case too.

### Step 6. Pin shared settings, not repeat them (R6)

The four jobs repeat checkout and Node setup (about 8 lines each). Do not add a composite action: it would add a second file for 8 lines, against "smallest change". The jobs have no `needs`, so they run in parallel.

### Step 7. README (R7)

Add `### Continuous integration` after the Test section's code block (before "Manual checks"), about 8 lines: the trigger, the four jobs and the commands each runs (a table with job, what it runs and needs), that `e2e` has a 15-minute limit and no retry, that a failed `e2e` run uploads `web/test-results/` as the artifact `e2e-test-results` (download from the run's page, open with `npx --prefix web playwright show-trace`), and that making the jobs required checks is a GitHub setting (branch protection). In the Smoke test section, add one sentence: "The same command runs in CI (see Continuous integration)."

## Interfaces and data

- No endpoints, data or configuration changes. No runtime dependency. No secrets: the demo project and the emulators need none.
- The workflow's job names `lint`, `build`, `test` and `e2e` are the names GitHub shows as status checks; branch protection (out of scope) will refer to them.

## Tests

CI has no unit test of its own (TEST-3: essential tests only; a test that parses YAML would test the tool, not the behaviour). Each requirement is checked by running the workflow.

| ID | Check | Requirement | New / existing |
| --- | --- | --- | --- |
| T1 | Validate `ci.yml` locally: `npx --yes yaml-lint .github/workflows/ci.yml` (or `node -e` with the `yaml` package present in `node_modules`) exits 0; `actionlint` if installed | R1–R7 (syntax) | new, manual |
| T2 | After the branch is pushed with no PR: the Actions tab shows no run for it (`gh run list --branch e2e-ci` is empty) | R1 | new, manual |
| T3 | After the PR to `main` opens: `gh run list --branch e2e-ci` shows one run with four jobs `lint`, `build`, `test`, `e2e`, all green, started together | R1–R6 | new, manual |
| T4 | A second push to the PR branch while the first run is active: the first run ends `cancelled` | R6 | new, manual (task-testing may skip it if the first run finishes first; then it checks `concurrency` in the file) |
| T5 | A throwaway commit that breaks the smoke journey (for example a wrong text in an `e2e` selector) makes only `e2e` fail and the run shows the artifact `e2e-test-results`; the commit is then reverted | R5, R7 | new, manual |
| T6 | `npm --prefix api run lint && npm --prefix web run lint` after the README edit (Prettier checks Markdown if configured) prints nothing | R7 | existing |

Commands: T1 as above; T2–T5 with `gh run list`, `gh run view <id>` and `gh run view <id> --json jobs`. The existing suites (`test`, `e2e`) are not rerun for a change that touches no code, except by CI itself.

T5 pushes a deliberately failing commit; do it only on the task branch and only if the user agrees at the task-testing phase (it costs one CI run and adds two commits to the history).

## Placeholders and tech debt

None. `ci-caching` and `ci-required-checks` are follow-ups named in the scope, not placeholders in code.

## Size

- Production code: 0 lines; one new workflow file of about 100 lines of YAML and about 15 lines of README. New runtime dependencies: none.
- Increment budget: fits (2 files).

## Risks

- A fresh runner lacks the Playwright system libraries: `--with-deps` installs them.
- The emulator download (`firebase-tools` fetches the Firestore, Auth and Storage jars at the first start) is slow or fails on the first run: the job `timeout-minutes` bounds the hang; caching is the follow-up `ci-caching`.
- The smoke test needs Internet (TD-e2e-smoke-1): GitHub runners have it.
- `ubuntu-latest` moves to a new image with a different default Java or Node: both are set by `setup-java` and `setup-node`, so only the OS libraries can change.
- Flaky e2e (KI-e2e-smoke-1, -3): the user chose no retry; a flaky failure shows as a failed run and is re-run by hand ("Re-run failed jobs").
- Action major versions go stale: pinned to a major (`@v7`), not a commit SHA, to keep the file readable; Dependabot is out of scope.

## Changes since the previous version

First version.
