---
task: room-chores-sort
artifact: review
round: 1
plan_version: 1
reviewed_commit: fbac298
verdict: approved
---

# Code review: room-chores-sort, round 1

## Reviewed

- `git diff main...fbac298`: 5 code files (+~200 / -28 lines, mostly tests), plus task files
- build: succeeded; test: 528 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `0e2720d` | 1. `parseSort` with a key list | conforms; the one-argument call keeps `SORT_KEYS` |
| 2 | `3a11e8b` | 2. Builder prop | conforms; `exclude` default is a factory, emits stay new arrays (JS-8) |
| 3 | `77a6685` | 3. `RoomChores.vue` | conforms; `shown` used in the template, `openDelete` and `focusAfterDelete`; `v-else` directly follows the `<template v-if>`; `router.replace` passes only `query` |

The deviation in increment 3 (due dates in the delete-focus test data) is justified: tests only, production code unchanged.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/RoomChores.vue:19-20` | `ROOM_SORT_KEYS` and `HIDDEN_KEYS` express the same fact twice (one is `SORT_KEYS` minus `room`); they could drift | | none required; accepted as is |

## Previous findings

First round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none (F1 is a nit, left as is)

## Decision

Approved: every plan step has an increment, the tests cover R1–R6, no security-relevant change, no leftovers. Continue with task-testing.
