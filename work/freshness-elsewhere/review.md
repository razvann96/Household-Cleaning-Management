---
task: freshness-elsewhere
artifact: review
round: 1
plan_version: 1
reviewed_commit: 74e41ba    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: freshness-elsewhere, round 1

## Reviewed

- `git diff main...74e41ba`: 14 code and test files, +302 / -19 lines (production: 106 / -13 in 7 files, plus 2 message files)
- build: succeeded; test: API 262 passed, 0 failed, web 495 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `e86049b` | 1. API helper | conforms; logic identical to `web/src/freshness.js` (a diff differs only in comments); the web header note is justified (critique suggestion 1) |
| 2 | `1fc01be` | 2. The plan response | conforms; `freshnessOf(dated)` covers every household chore, on the normal and the away plan; `buildPlan` unchanged; the 40 % check moved to its own test (justified) |
| 3 | `b3a1fc4` | 3. FreshnessLine.vue, 4. Today, 6. Messages and store comment | conforms; the `TodayAway` / `BaseState v-else-if` / `v-else` chain is intact; `to` and `min-height` are `undefined` without `home`; TD size row justified |
| 4 | `57e7824` | 5. Room page | conforms; the score is derived from the store in the template, so it follows chore changes |
| 5 | `9b7a306` | test tidy-up | conforms; only `CALLER`'s profile lists the extra households (TEST-4) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | none | — | — |

Checked without a finding: no new Firestore read; the digest reads only `plan.chores`; no new endpoint, input or auth path (security unchanged); tests cover R1–R8 with the scope's exact criteria (25 %, `null`, away, 72 % ro/en, 50 → 75 % after Done, Room page tint and "No scheduled chores"); no debug output or dead code; size 121 lines in 9 files, no dependency.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; TD-freshness-elsewhere-1 records the two views past VUE-1, 222 and 206 lines, verified)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing. task-doc-updates records the D223 amendment (home score also in the API for the today plan) and corrects the stale TD-realtime-today-F2 line count in `docs/TECH_DEBT.md`.
