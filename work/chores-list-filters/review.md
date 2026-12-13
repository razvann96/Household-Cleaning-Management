---
task: chores-list-filters
artifact: review
round: 1
plan_version: 2
reviewed_commit: 6b79ca6    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-list-filters, round 1

## Reviewed

- `git diff main...6b79ca6`: 7 code files, +455 / -6 lines (production: 5 files, +247 / -5; tests: 2 files)
- build: success; test: API 257 passed, web 459 passed (60 files), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `b016ed9` | 1. `choreFilters.js` | conforms; `hasFilters` omitted (no caller), deviation justified; T1–T3 cover the plan's cases (empty `assignee` instead of empty `room` for the `null` case: same `text()` path) |
| 2 | `d4a8d82` | 2. `ChoreFilters.vue`, 4. Texts | conforms; C1 done (`role="button"`, `:aria-pressed`), explicit `:value`, one-way chip binding with a new object (JS-8); merging step 4 into this commit justified; 7 keys in both locales |
| 3 | `be800f2` | 3. `ChoresView.vue` | conforms; `router.replace` with `withFilters`, filter before sort, empty-state branch on the unfiltered list unchanged, Clear filters keeps `sort`; T4–T7 match the plan |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/ChoreFilters.vue:58` | The template has two root `div`s (a fragment), so an attribute or class later put on `<ChoreFilters>` would not fall through (Vue warns). No caller passes one today | — | none; wrap in one root only if a caller ever needs attributes |

Checked without findings: AND/OR logic and pool vs uid (`!chore.assignee`); stale room/assignee kept and shown as "No longer available" (R6); invalid and repeated `due` tokens canonicalized; empty filters omitted from the query (no bare `?room`); a sort change keeps the filters (`setCriteria` spreads `route.query`); options built from the store only, no new request; 44 px targets for chips and clear icons as in `HistoryFilters` (VUE-6, manual check left to task-testing); all texts through vue-i18n (VUE-5); `ChoresView.vue` stays well under 200 lines (VUE-1); no debug output or dead code; no security-relevant change (web-only, read-only, no new input reaches the API).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders, no `TODO` in the diff)
- Accepted as debt in this review: none (F1 needs no change)

## Decision

Approved: continue with task-testing, including the manual check of the plan (360 px, 44 px targets, RO/EN, reload, Back).
