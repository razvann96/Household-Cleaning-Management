---
task: ci-required-checks
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: ci-required-checks, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R5 by Step 2 and T2; R6 by Step 3 (manual run by the user, stated); R7 by Step 4; R8 by Step 1 |
| One logical increment; existing behavior keeps working | pass | no production code; R8 touches one test assertion |
| Within the increment budget (files, lines, dependencies) | pass | 4 files, 0 production lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1 and T2 with commands; `bash -n` for the script; negative check for R8 |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 130 lines |
| Follows `docs/standards/` (rule IDs) | pass | TEST-1 (`api/test/*.test.js`), TEST-3 (one test for R1-R5), TEST-4 (no shared data) |
| Consistent with `docs/ARCHITECTURE.md` | pass | no architecture change |
| No over-engineering | pass | no YAML parser, no extra options; one script, one test |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | see notes below |
| Risks identified | pass | job rename, 422 on a wrong field, strict mode, `{owner}/{repo}` |

Verified against the code: `ci.yml` has the job IDs `lint`, `build`, `test`, `e2e` at two-space indentation and no `name:` override, so the check names equal the IDs; `api/test/digest.test.js:98` is the `logged.mock.calls[0]` assertion; `api` lint is `eslint . && prettier --check .` and `node --test` picks up the new test file. Ruleset body: `actor_id` 5 is the Admin role, `required_status_checks` entries with only `context` are accepted, the list endpoint returns an array so the `--jq` filter works, and `gh api` fills `{owner}/{repo}`.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- Step 3: the first `"name"` key is found with `sed`; if the file is ever reformatted onto one line, it would break. Reading it with `node -p` would be sturdier, but the plan says `gh` only, so keeping `sed` is acceptable.
- T2 could also assert that `name` is `main`, which the script relies on; this costs one line.
- In the R8 snippet, `String(call.arguments[0])` on an `Error` gives "Error: boom", which still matches `/boom/`.

## Decision

approved: development can start.
