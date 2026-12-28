---
task: ci-required-checks
artifact: scope
version: 1
status: confirmed
branch: ci-required-checks
roadmap_item: ci-required-checks
---

# Scope: Required CI checks on main

## Goal

`main` can only change through a pull request whose four CI jobs (`lint`, `build`, `test`, `e2e`) have passed on an up-to-date branch, and the rule is stored in the repository so it can be recreated.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `.github/rulesets/main.json` defines a ruleset for `refs/heads/main` | Given the file, when parsed, then it targets the default branch and has the rules of R2 to R4 |
| R2 | The ruleset requires the status checks `lint`, `build`, `test`, `e2e`, with "branch must be up to date" (strict) | Given an open PR, when any of the four has not passed or the branch is behind `main`, then GitHub does not allow the merge |
| R3 | The ruleset requires a pull request with 0 approvals | Given a direct push to `main` by a non-admin, then it is rejected; a PR merged with `gh pr merge --merge` still works |
| R4 | The ruleset blocks deletion and force-push of `main` | Given `git push --force` or deleting `main`, then it is rejected |
| R5 | The repository admin role bypasses the ruleset | Given the owner, when pushing or merging with a failing check, then GitHub allows it (the owner can override) |
| R6 | `scripts/apply-main-ruleset.sh` applies the file with `gh api`, creating the ruleset or updating it by name, so a second run changes nothing | Given a repo with and without the ruleset, when the script runs twice, then exactly one ruleset named `main` exists and the second run reports "updated" |
| R7 | The script and the file are checked without GitHub | Given a `node:test` (or shell) check, when it runs, then it reads the JSON and asserts the four check names equal the job IDs in `ci.yml` |
| R8 | The digest scheduler test no longer depends on Node's `ExperimentalWarning` (CI run 52351376433 failed on it): it finds the logged error by its message, not as the first `console.error` call | Given Node 22 on CI, when `npm --prefix api test` runs, then `digest.test.js` passes with the warning printed, and still fails if "boom" is never logged |

## Out of scope

- Applying the ruleset: the user runs the script once, after the merge (the agent does not change repository settings).
- Required approvals, CODEOWNERS, signed commits, merge queue.
- CI changes (`ci-caching` stays a follow-up); production code (R8 changes a test only); new dependencies.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Repository ruleset (JSON + `gh api`) | Versioned, reviewable, has bypass actors | `gh` and admin rights needed | chosen |
| Classic branch protection | Simpler API | No bypass list, older | rejected |
| Manual Settings clicks | No code | Not reproducible | rejected |

Sources:

- https://docs.github.com/en/rest/repos/rules (create and update a ruleset)
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## Constraints and assumptions

- Repo `razvann96/Household-Cleaning-Management`, public, the user has ADMIN, `main` is unprotected today.
- Check names are the job IDs of `.github/workflows/ci.yml`; renaming a job must update the ruleset (R7 guards it).
- Shell: Bash (Git Bash on Windows, `gh` already installed); the script uses `gh api` and no other tool.
- Plans on a free public repository support rulesets.

## Impact

- Code areas touched: `.github/rulesets/main.json`, `scripts/apply-main-ruleset.sh`, one check, the one-line fix in `api/test/digest.test.js`, README or `docs/ARCHITECTURE.md` note (written by task-doc-updates).
- Blast radius: low in code (R8 first, so `test` is green before the rule is applied); after applying, every later change to `main` goes through a PR with green CI (the owner can bypass).
- Increment budget: fits (no production code, 4 files, no dependency).

## Follow-ups

- ci-caching: already listed.

## Open questions

- None
