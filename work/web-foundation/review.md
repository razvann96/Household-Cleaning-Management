---
task: web-foundation
artifact: review
round: 1
plan_version: 1
reviewed_commit: edf2f0b    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: web-foundation, round 1

## Reviewed

- `git diff main...edf2f0b`: 31 files, +6764 / -0 lines (of which `web/package-lock.json` 5811, task files 449)
- build: succeeded (`HomeView` in its own chunk); test: API 7 passed, 0 failed; web 6 passed (3 files), 0 failed; lint: no problems (`oxlint`, `eslint`, `prettier --check`), `git status --porcelain` empty afterwards

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `a0248c8` | 1. Scaffold, unchanged | conforms; generated code only |
| 2 | `3f70f01` | 3. Dependencies and scripts; 4. Formatting and lint configuration | conforms; no `--fix` or `--cache`, `app/project-rules` after `skipFormatting`, rest is Prettier reformatting |
| 3 | `92ccf3d` | 5. Vite configuration | conforms |
| 4 | `be95554` | 6. HTTP client | conforms; non-JSON error body and `fields` only on 400 handled as planned; see F1 |
| 5 | `68f6b89` | 7. i18n | conforms; comma-below ș/ț, keys as planned |
| 6 | `2f7bd6f` | 2. Remove the demo content; 8. App, router and home page | conforms; demo files gone (R1), lazy route (R2, VUE-4), no hard-coded template text (VUE-5) |

Step 9 (tests) is spread over increments 4–6. The grouping 1, 3+4, 5, 6, 7, 2+8 is justified in `dev-log.md` (GIT-3, critique suggestion). Choices settled in the plan or critique conform: developer-only English `ApiError` messages, the static `<title>` and `lang="ro"`, the literal `Up for 42 s` in T4, `createPinia()` without a store, the create-vue version ranges.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/api/http.js:15-16` | The comment says the dev proxy answers a stopped API "with a 500"; the dev log measured `502 Bad Gateway` with `text/plain`. Behaviour is correct, only the comment is stale. | JS-5 | Say "an error status without a JSON body" (or 502). |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1 (fix in the next development round of this task, if any, or in the next task that touches `http.js`)

## Decision

Approved: continue with task-testing.
