---
task: api-foundation
artifact: review
round: 1
plan_version: 1
reviewed_commit: d93a75b    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: api-foundation, round 1

## Reviewed

- `git diff main...d93a75b`: 19 files, +2635 / -0 lines (code: 10 production files, 160 lines; 3 test files, 107 lines; lock file 1955 lines; task files)
- build: none (`web/` does not exist yet); test: 7 passed, 0 failed (`npm --prefix api ci && npm --prefix api test`, no `api/.env`); lint: no problems, no output

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `5996edb` | 1. Package and dependencies; 7. Lint and format | conforms; plan versions locked in the lock file; `curly` after `eslintConfigPrettier`; `.env.example` moved here from step 2 (justified, no impact) |
| 2 | `549b3ad` | 3. Health route; 4. Error middleware; 5. App | conforms; helmet first; `CLIENT_MESSAGES` as a `Map` and T4 with `Content-Type` follow the critique; T5 without the `at ` check (critique suggestion); see F1 |
| 3 | `8582c76` | 2. Configuration; 6. Server | conforms; `PORT=abc` and `PORT=70000` print the message naming `PORT` and exit 1 (checked); signal handling as planned |
| 4 | `00238f5` | follow-up to step 1 | removes two stale `version` lines from the lock file; separate commit justified (GIT-5: no rewriting) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/middleware/errors.js:22` | A 4xx error without a message (for example a thrown `{ status: 400 }`) answers `400 {}`, outside the error format. Not reachable today: no code throws such a value, and body-parser errors always have a message. The API-6 snippet behaves the same. | API-4 | When a later task adds its own 4xx errors, fall back to a fixed message when `error.message` is missing or empty. |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; `tech-debt.md` has none)
- Accepted as debt in this review: F1

## Decision

Approved: continue with task-testing. All 11 requirements are implemented. Tests cover R1–R7, and the lint and test commands cover R10 and R11. Error responses carry helmet's headers and leak no 5xx message or stack. Nobody has checked R9 by hand yet (Ctrl+C under `npm --prefix api run dev`, then exit code 0 from the bare `node` process): task-testing checks it, together with R8 and R2, using the plan's manual steps.
