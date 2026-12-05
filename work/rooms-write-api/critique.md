---
task: rooms-write-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: rooms-write-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 → Steps 1–5, T1–T8; R8's "any member" checked by T1 (role `member`) |
| One logical increment; existing behavior keeps working | pass | `scheduleChores` extraction guarded by `catalog-build.test.js:24`; moving the `roomId` check to `router.param` guarded by `households.test.js:209` (`a%2Fb`, `/nope/rooms/kitchen`) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~220–260 lines in 5 production files (`createRoom` ~25, rename ~20, delete ~25, routes ~70, validation ~45, build ~25); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 8 tests, one per requirement plus 401/403/409 data guards (TEST-3); T2's offsets match the catalog (bathroom: two 3-day → 0, 1; three 7-day → 0, 2, 4) |
| Concise: under about 200 lines, snippets only for critical parts | pass | 162 lines; snippets only for `buildNewRoom` and the `createRoom` transaction |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5 reads first in every transaction; DATA-8 rename in the same transaction (stronger than the batch the rule names); API-3 201 + `Location`, 204, 409; API-5 / SEC-9 allow-lists; JS-1 fix of TD-households-write-api-F2 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order kept (`roomId` param runs after `householdId`, path order); D55 staggering reused; D52/D53 names; new decisions listed for task-doc-updates |
| No over-engineering | pass | reuses `buildChores`, `firstDueAt`, `collect`, `checkName`; no new layer or option beyond `?cascade=true`, which the scope chose |
| Placeholders recorded, with what removes them | pass | none needed; TD-rooms-chores-views-2/-F1 move to `appliances-write-api` as the scope decided |
| Snippets correct and secure | pass | `createRoom`: all three reads before writes, auto-ID matches `ID_PATTERN`, `toRoom(id, room)` fits the planned signature; `cascade` accepts only the exact string `"true"` |
| Risks identified | pass | parallel POSTs at 29 rooms, param order, missing profile, extraction |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- Step 5: build the 409 message from `MAX_ROOMS` (`` `A household has at most ${MAX_ROOMS} rooms` ``), as `CONFLICTS.limit` does with `MAX_OWNED`, so the number lives in one place.
- Step 4: give both chore queries `.select()` (rename and delete only need the refs), as the rename bullet already does.

## Decision

Approved: development can start.
