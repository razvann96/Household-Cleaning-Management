---
task: ci-required-checks
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Required CI checks on main

## Summary

Add a GitHub repository ruleset for `main` as a versioned JSON file, a small Bash script that creates or updates it through `gh api`, and a `node:test` check that keeps the ruleset's check names equal to the job IDs in `ci.yml`. Also fix the flaky digest scheduler test (R8) so `test` is green before the rule is applied. The plan does not apply the ruleset; the user runs the script after the merge.

## Context

- `.github/workflows/ci.yml`: job IDs `lint`, `build`, `test`, `e2e` (two-space-indented keys under `jobs:`); these are the check names.
- `api/test/digest.test.js:98`: `logged.mock.calls[0]` is the first `console.error` call; on Node 22 an `ExperimentalWarning` (from the timer mock) can reach it first, so the assertion fails (CI run 52351376433).
- `api/package.json`: `node --test` runs `api/test/*.test.js` inside the emulators; `lint` is ESLint + Prettier over `api/`.
- `scripts/` does not exist yet; `.github/rulesets/` does not exist yet.
- TEST-1, TEST-3 (essential tests only), TEST-4 (independent tests).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/test/digest.test.js` | modify | R8: find the "boom" log by message |
| 2 | `.github/rulesets/main.json` | create | R1-R5: the ruleset |
| 3 | `scripts/apply-main-ruleset.sh` | create | R6: create or update the ruleset by name |
| 4 | `api/test/main-ruleset.test.js` | create | R7: JSON checked against `ci.yml` |

## Steps

### Step 1. Fix the digest test (R8)

Replace line 98 so the assertion searches all calls, and so it still fails when "boom" is never logged:

```javascript
const messages = logged.mock.calls.map((call) => String(call.arguments[0]));
assert.ok(
  messages.some((message) => /boom/.test(message)),
  "the failed run is logged",
);
```

`String(...)` keeps it safe if an argument is an `Error` or a non-string. Nothing else in the test changes.

### Step 2. The ruleset file (R1-R5)

`.github/rulesets/main.json`, in the shape of the "create a repository ruleset" API body:

```json
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "bypass_actors": [{ "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always" }],
  "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": false
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "lint" }, { "context": "build" },
          { "context": "test" }, { "context": "e2e" }
        ]
      }
    }
  ]
}
```

`actor_id: 5` is the built-in Admin repository role (R5). Format the file the way Prettier does (it is outside `api/`, so lint does not check it). Verify the field names against the docs page in `scope.md` while writing it.

### Step 3. The apply script (R6)

`scripts/apply-main-ruleset.sh`, Bash, `set -euo pipefail`, only `gh`. It works from the repo root of the current checkout (`gh` fills `{owner}/{repo}`).

Logic:

1. `name` = the `name` field of the JSON, read with `gh`-free means: `sed -n 's/.*"name": *"\([^"]*\)".*/\1/p' "$file" | head -n 1` (the first `name` key is the ruleset's; `context` keys differ).
2. `id=$(gh api "repos/{owner}/{repo}/rulesets" --jq ".[] | select(.name == \"$name\") | .id")`.
3. If `id` is empty: `gh api --method POST "repos/{owner}/{repo}/rulesets" --input "$file" >/dev/null` and `echo "created ruleset $name"`.
4. Otherwise: `gh api --method PUT "repos/{owner}/{repo}/rulesets/$id" --input "$file" >/dev/null` and `echo "updated ruleset $name (id $id)"`.

A second run takes branch 4, so exactly one ruleset exists. Mark it executable (`git update-index --chmod=+x`). A `--help`-free usage comment at the top says: needs `gh auth login` with admin rights; run once after merging this task.

### Step 4. The consistency test (R7)

`api/test/main-ruleset.test.js`, no emulator, no network. Reads `../../.github/rulesets/main.json` and `../../.github/workflows/ci.yml` with `node:fs`, via `new URL(..., import.meta.url)`.

- Job IDs: lines matching `/^  ([a-z0-9_-]+):\s*$/` between the `jobs:` line and the end of the file (no YAML dependency).
- Check names: the `required_status_checks` rule's `parameters.required_status_checks[].context`.
- One test asserts: sorted check names equal sorted job IDs; `strict_required_status_checks_policy` is `true`; the file has a `pull_request` rule with 0 approvals, a `deletion` rule and a `non_fast_forward` rule; the target is `refs/heads/main`; the bypass actor is `RepositoryRole` 5. This covers the static half of R1-R5 in one test, as the requirements are one file.

### Step 5. Manual check of R6 (by the user, after merge)

Not run by the agent (it must not change repository settings). Documented in the test report as "not run": `bash scripts/apply-main-ruleset.sh` twice; expect "created", then "updated". The agent runs only `bash -n scripts/apply-main-ruleset.sh` (syntax) and, if available, `shellcheck`.

## Interfaces and data

- Command: `bash scripts/apply-main-ruleset.sh` (no options). Exit 0 on success; non-zero if `gh` fails (`set -e`).
- No data model, configuration or dependency changes.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/digest.test.js` | scheduler survives a failed run; the "boom" error is found among the logged errors, regardless of other logs | R8 | existing, modified |
| T2 | `api/test/main-ruleset.test.js` | ruleset JSON matches `ci.yml` job IDs and holds the rules of R1-R4 and the bypass of R5 | R1-R5, R7 | new |

Commands:

- `npm --prefix api test` (T1, T2 and every existing test; needs Java for the emulators)
- `npm --prefix api run lint` (Prettier covers the new test file)
- `bash -n scripts/apply-main-ruleset.sh`
- R8 negative check, one line, not committed: temporarily change `/boom/` to `/never/` in T1 and confirm it fails, then revert.
- R6 and the live effect of R2-R5: manual by the user after merge (see Step 5).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: 0 lines; the script is about 25 lines in 1 file and the ruleset about 40 lines of JSON; new runtime dependencies: none
- Increment budget: fits (4 files)

## Risks

- Renaming a CI job breaks the required check and blocks merges: T2 fails first.
- A wrong field name makes `gh api` return 422: the user sees it on the first run; the field names are checked against the docs in Step 2.
- `{owner}/{repo}` placeholders need a checkout whose `origin` is the GitHub repo: true here.
- Strict mode with every PR needing a fresh rebase can be annoying: the admin bypass (R5) is the escape hatch.
