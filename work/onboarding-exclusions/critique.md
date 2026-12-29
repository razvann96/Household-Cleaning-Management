---
task: onboarding-exclusions
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: onboarding-exclusions, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R7 map to Steps 1-3 and T1-T4; R4 cascade follows from `buildChores` reading `room.appliances` |
| One logical increment; existing behavior keeps working | pass | `exclude` is optional and defaults to `{}`; the new `parseCreateBody` parameter is only used where `templateId` is valid |
| Within the increment budget (files, lines, dependencies) | pass | 3 production files, about 80 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1-T4 cover the success path and the 400 cases; `npm --prefix api test` and lint given |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 100 lines |
| Follows `docs/standards/` (rule IDs) | pass | API-5, SEC-9 (validation before any write, entry cap), JS-8 (pure build), DATA-5 (same transaction) |
| Consistent with `docs/ARCHITECTURE.md` | pass | no stored-shape change; verified `buildRooms`, `buildChores`, `scheduleChores`, `collect`, `TEMPLATE_IDS`, `NAMES.ro` and `catalog` exist as the plan uses them |
| No over-engineering | pass | one index helper, one check function |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | IDs come from the catalog, not the request; entries are type-checked and length-capped before the Set lookups, so no 500 |
| Risks identified | pass | |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- Step 1's snippet builds `dropped` as a Set but filters rooms and appliances with `includes` and `some`; with at most 200 entries this is fine, but a Set for rooms keeps the three filters alike.
- `checkExclude` should reject an `appliances` entry whose `roomId` or `type` is not a string before building `"${roomId}/${type}"`, so `{roomId: "a", type: "b/c"}` style tricks cannot collide with another key; the plan's Risks section already says this, so make T3 include one such entry.
- Add `Number`-free guards such as `Array.isArray` for each key in the same loop that applies the 200-entry cap, so the cap never runs on a non-array.

## Decision

approved: development can start.
