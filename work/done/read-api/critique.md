---
task: read-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: read-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 map to steps 1–4 and tests T1–T8 |
| One logical increment; existing behavior keeps working | pass | new read-only routes; `createApp` gets two defaulted options |
| Within the increment budget (files, lines, dependencies) | pass | 4 production files, about 170 lines, no new dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T8; `npm --prefix api test` and `lint`; web not affected |
| Concise: under about 200 lines, snippets only for critical parts | pass | 158 lines; two short snippets |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1/2/9, API-4/8/9, SEC-9 and TEST-4 are applied as cited |
| Consistent with `docs/ARCHITECTURE.md` | pass | paths and fields match the data model; `memberIds` is stripped |
| No over-engineering | pass | one helper, one store, one router; no library, no pagination |
| Placeholders recorded, with what removes them | pass | TD-read-api-1 (`auth-api`) and `choreCount` |
| Snippets correct and secure | pass | checked with Node 24: `en-CA` gives `2026-12-11` for the fixed clock in `Pacific/Auckland` and `2026-12-10` in UTC; `router.param` in Express 5 forwards rejected promises to `errorHandler` (`router/lib/param.js`) |
| Risks identified | pass | |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- T7 lists many cases (each route, room, `%2F`, two `due` values); keep them as short table-driven assertions in one test so it stays within "essential".
- `app.js` today builds the catalog store inline; building `householdStore` as a default parameter, as the plan says, is fine, but keep the two styles consistent in the comment above `createApp`.
- Document in `docs/ARCHITECTURE.md` (task-doc-updates, not now) that `due` uses the household time zone.

## Decision

approved: development can start.
