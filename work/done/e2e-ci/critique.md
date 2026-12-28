---
task: e2e-ci
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: e2e-ci, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R7 map to Steps 1-7; `--only firestore,auth,storage` in both scripts matches R4 |
| One logical increment; existing behavior keeps working | pass | No code, test or config change |
| Within the increment budget (files, lines, dependencies) | pass | 2 files, 0 production lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | Manual T1-T6 through `gh run`; a YAML test would be over-testing (TEST-3) |
| Concise: under about 200 lines, snippets only for critical parts | pass | About 120 lines |
| Follows `docs/standards/` (rule IDs) | pass | TEST-3 cited correctly |
| Consistent with `docs/ARCHITECTURE.md` | pass | No architecture change |
| No over-engineering | pass | No composite action, no matrix, no retry |
| Placeholders recorded, with what removes them | pass | None needed |
| Snippets correct and secure | pass | Verified against the code (see below) |
| Risks identified | pass | Emulator download, Playwright libraries, Internet, flakiness |

Verified against the code and GitHub: `api` `test` and `web` `test:e2e` use `firebase emulators:exec --only firestore,auth,storage` and the second reaches `firebase-tools` through `npm --prefix ../api exec`, so `api` needs `npm ci` in `e2e`. `retries: 0`, `trace: "retain-on-failure"`, `web/.gitignore` has `/test-results/`, and the README has Smoke test (l.134), Test (l.145) and Manual checks (l.159) headings. Action majors match `releases/latest`: checkout v7.0.1, setup-node v7.2.0, setup-java v6.3.0, upload-artifact v7.0.2. Lint scripts exist in both parts.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| - | - | None | - |

## Suggestions

- Step 6 is a design note, not a step; fold it into Summary or drop the heading.
- T6 lints `api/` and `web/`, which do not include the root `README.md`; it cannot fail on the README edit. Drop it or say "no code changed".
- `cancel-in-progress` also cancels an older run of `main` when two merges land quickly; acceptable, but the README could say so.
- Add `timeout-minutes` to the `e2e` job explicitly in the snippet, since R5 requires it.

## Decision

approved: development can start.
