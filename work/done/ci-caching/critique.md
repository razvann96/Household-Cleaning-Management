---
task: ci-caching
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: ci-caching, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 step 1, R2 step 2, R3 install step kept, R4 step 3 and T1; README step covers the docs note |
| One logical increment; existing behavior keeps working | pass | CI-only; a miss behaves as today |
| Within the increment budget (files, lines, dependencies) | pass | 2 files, 0 production lines, no runtime dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1 is the existing ruleset test; R1-R3 are checked in the PR logs, which is the only way to observe a cache hit |
| Concise: under about 200 lines, snippets only for critical parts | pass | 106 lines |
| Follows `docs/standards/` (rule IDs) | pass | no code touched; `permissions: contents: read` stays enough for `actions/cache` |
| Consistent with `docs/ARCHITECTURE.md` | pass | no component or data change |
| No over-engineering | pass | two cache steps, no new tooling |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | see notes below |
| Risks identified | pass | Playwright advice, wrong path, first-run miss, corrupt cache |

Verified against the repo: `ci.yml` has the four jobs and the `playwright install --with-deps chromium` step; `firebase-tools` is in `api/package.json` and `api/package-lock.json` (both `test` and `e2e` start emulators through the API's CLI, so the `api/package-lock.json` key is right); `@playwright/test` 1.65.2 is pinned in `web/package.json` and so is in `web/package-lock.json`; the README "Continuous integration" section exists; ROADMAP lists `ci-caching`.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- Step 1 `restore-keys`: with a prefix match, `actions/cache` saves a new entry on every lock change, so old entries pile up until GitHub evicts them. Harmless; leave it.
- The YAML check command depends on Python; a plain read of the file is enough, as the plan already allows.
- If the second run shows the jar path is wrong, fix it in development, as the Risks section says.

## Decision

approved: development can start.
