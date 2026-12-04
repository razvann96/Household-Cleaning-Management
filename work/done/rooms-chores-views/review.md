---
task: rooms-chores-views
artifact: review
round: 1
plan_version: 3
reviewed_commit: b56eb97
verdict: approved
---

# Code review: rooms-chores-views, round 1

## Reviewed

- `git diff main...b56eb97`: 25 files (20 outside `work/`), +1188 / -12 lines
- build: built; test: API 32 passed, 0 failed; web 46 passed, 0 failed (12 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `7c0b73f` | 1. API: `due` on each chore | conforms; `nextDueAt === null` guard kept, `?due=` 400 and filter unchanged in behaviour; T1 |
| 2 | `cbbe89c` | 2. Config module | conforms; `TODO(TD-rooms-chores-views-1)` present; T2 |
| 3 | `ff05cb2` | 3. Rooms store | conforms; `idle` initial state, no-ID path calls no API; T3 |
| 4 | `e29b20d` | 4. Chores store | conforms; `Promise.all` (JS-7), household failure fails the load; T4 |
| 5 | `a35c57f` | 6. Texts | conforms; three-form plurals justified; committed early so every commit passes (justified) |
| 6 | `defbb79` | 5. `ChoreRow` | conforms; text carries the badge meaning; T7 |
| 7 | `0185e0b` | 5. Views, 6. Router | conforms; state order loading → error → not-found → content, `idle` counts as loading (C2), counts only when chores `loaded` (S2), lazy routes (VUE-4), `App.spec.js` adjusted as planned (TEST-7); see F1, F2 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/views/RoomView.vue:40` (`applianceLabel`) | an appliance with no `name` and no string/`type` returns `undefined`, giving an empty chip | — | accepted as debt: removed with the appliance-shape row of `tech-debt.md` (`rooms-write-api`) |
| F2 | nit | `web/src/i18n/locales/rooms/ro.json` (`card.*`) | Romanian plurals for 20 and more lack "de" ("20 aparate"); vue-i18n's default plural rule has no Romanian third form | VUE-5 | accepted as debt (recorded by development); a Romanian `pluralRules` entry can fix it later |

No blocker, major or minor finding. Security: no API message reaches the page (tested), no token or secret handling changed, the household ID comes only from the developer's environment. Size: 9 production code files plus one comment line, about 310 lines; at the budget limit, as the plan expected.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TD-rooms-chores-views-1`; the two shortcuts without a code ID are in `tech-debt.md`, as the plan says)
- Accepted as debt in this review: F1, F2
- Known issue for `task-doc-updates`: the Rooms navigation item is not highlighted on `/rooms/:roomId` (`dev-log.md`)

## Decision

approved: continue with task-testing. The tester runs the full manual check with emulator data (not done in development).
