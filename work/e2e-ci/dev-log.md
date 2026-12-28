---
task: e2e-ci
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: e2e-ci

## Increment 1: plan steps 1-6, the workflow

- Commit: `0344a30` chore(e2e-ci): add GitHub Actions workflow with lint, build, test and e2e jobs
- Changes: `.github/workflows/ci.yml`: triggers (PR and push on `main`), read-only permissions, concurrency group, jobs `lint`, `build`, `test`, `e2e` as in the plan
- Decisions: none
- Tests: T1 (`npx yaml-lint`) passes; `actionlint` is not installed
- Review focus: action majors (checkout v7, setup-node v7, setup-java v6, upload-artifact v7); `api` `npm ci` in `e2e` for `firebase-tools`; `if: failure()` upload
- Deviation from the plan: none

## Increment 2: plan step 7, the README

- Commit: `8a56068` docs(e2e-ci): document the CI workflow in the README
- Changes: `README.md`: a "Continuous integration" section after the lint note, before "Manual checks"; one sentence in the Smoke test section
- Decisions: the section sits after the web-lint paragraph so that paragraph stays under Test
- Tests: T6, both lint commands print nothing
- Review focus: the job table matches the workflow
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: not rerun (no code changed; CI runs it) | n/a |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- T2-T5 need the branch pushed and a PR; task-gitops pushes. T5 (a deliberately failing commit) only with the user's agreement.
