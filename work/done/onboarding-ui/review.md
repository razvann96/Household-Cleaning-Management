---
task: onboarding-ui
artifact: review
round: 2
plan_version: 2
reviewed_commit: 5b39ff8    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: onboarding-ui, round 2

## Reviewed

- `git diff main...5b39ff8`: 29 files, +1257 / -56 lines
- build: built (the existing chunk-size warning only); test: API 0 failed, web 82 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–8 | `accb860` … `a9be47d` | steps 1–8 | unchanged since round 1 (see round 1) |
| 9 | `62b233a` | F1 | conforms; the guard sits in `submit()`, so Enter and click are both covered; the new test submits twice with `post` pending and expects one call |
| 10 | `2a89d62` | F2 | conforms; `profileFailed` is set by the store's `error` (immediate watch) and cleared only by `afterEach` with the store `loaded`. Checked paths: retry success (forced `replace` clears), retry failure (stays), a navigation link during the gate (stays until the guard's navigation ends, including a redirect to onboarding), a repeated failure (stays). `afterEach` is removed on unmount. The new test fails without the fix (dev log) and drives the store as the guard does |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F3 | nit | whole diff | Production code is 340 changed lines in 10 files (11 with `config.js` deleted; locale files apart), against "about 300". The overrun comes from the two review fixes in `App.vue` (+62/−2) and Prettier's breaks; the dev log states it. | AGENTS.md increment budget | None; accepted |

## Previous findings

| ID | Status |
| --- | --- |
| F1 | fixed in `62b233a`, with a test |
| F2 | fixed in `2a89d62`, with a test; not taken as debt |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (the task adds none)
- Accepted as debt in this review: none (F3 needs no change)

## Decision

approved: continue with task-testing. Manual focus: R4 retry, and a navigation link pressed while the profile error shows.
