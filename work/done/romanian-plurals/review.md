---
task: romanian-plurals
artifact: review
round: 1
plan_version: 1
reviewed_commit: 263aa9b    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: romanian-plurals, round 1

## Reviewed

- `git diff main...263aa9b`: 10 files, +386 / -10 lines (code and tests: 5 files, +96 / -10)
- build: built; test: API 257 passed, web 445 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `6c1dd7f` | 1. The Romanian plural rule; 2. Romanian messages; 3. Tests | conforms; rule matches the plan snippet with critique suggestion 1; one commit for steps 1–3 is justified in `dev-log.md` (rule and messages are only correct together) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| None | | | | | |

Checked without findings:

- Form-count convention: 4 → zero | one | few | other, 3 → one | few | other, other counts → `defaultRule`; `Intl.PluralRules("ro")` keeps 101–119 as "few" (T1).
- All Romanian plural messages (`|` in `locales/*/ro.json`: 8) follow the convention; no other Romanian message has a `|`.
- Callers (`RoomsView.vue:38,101,103` and the dialogs, onboarding) are unchanged and pass counts; English files untouched, T3 pins the texts.
- Rule is private, pure and commented (JS-4, JS-5, JS-8); tests build their own instances and describe behavior (TEST-4, TEST-6); T4 fixtures use `Array.from`.
- No security surface: static messages, no user input in the rule; no leftovers.

## Previous findings

Not applicable (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
