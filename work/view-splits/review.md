---
task: view-splits
artifact: review
round: 1
plan_version: 1
reviewed_commit: 951a6ea    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: view-splits, round 1

## Reviewed

- `git diff main...951a6ea`: 9 files, +478 / -104 lines (production: 4 files, +150 / -104)
- build: succeeds; test: 782 passed (API 263, web 519), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `6b93eac` | 1. Create `RoomAppliances.vue`; 2. Use it in `RoomView.vue` | conforms: markup moved unchanged except the three emits and `:disabled="!canAdd"`; `@add="openForm()"` keeps `selected` null; dialogs still outside the state branches (R3); scoped chip CSS moved; `TODO(TD-realtime-other-pages-1)` removed; `iconOf`, `UI_ICONS`, `label` still used in the view. Joined commit justified (GIT-3) |
| 2 | `f526a80` | 3. Create `TodayPlanList.vue`; 4. Use it in `TodayView.vue` | conforms: `empty` equivalent to the old check; `v-else` keeps the away / empty / list chain; `PostponeDialog`, `RoomCheckoffDialog`, `TodayNotice` unchanged (R6); `@record="onAction"` matches `record(chore, action)`. Joined commit justified (GIT-3) |
| 3 | none | 5. Check | rechecked: `RoomView.vue` 169, `TodayView.vue` 175 lines; no test file edited; no `[Vue warn]` in the run |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | No findings | — | — |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; TD-realtime-other-pages-1 and TD-freshness-elsewhere-1 are resolved, for task-doc-updates to close in `docs/TECH_DEBT.md` and `docs/ROADMAP.md`)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
