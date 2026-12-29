---
task: onboarding-tick-list
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: onboarding-tick-list, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 to R9 map to steps and T4 to T11 |
| One logical increment; existing behavior keeps working | pass | Default path posts the same body; T8, T12 pin it |
| Within the increment budget (files, lines, dependencies) | pass | About 230 lines, 4 production files, no dependency (budget 300 / 10) |
| Testable: essential tests mapped to requirements, commands given | pass | T1 now imports only `catalog.json` and `templates.js` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 140 lines; one snippet |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-5, JS-8, TEST-5 respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | Web only; API `exclude` and template route exist |
| No over-engineering | pass | One helper, one component |
| Placeholders recorded, with what removes them | pass | None; duplicated ID rules named as known cost |
| Snippets correct and secure | pass | `excludeOf` handles `classic` partial parents |
| Risks identified | pass | Includes the fallback if Vitest refuses the path outside `web/` |

## Previous required changes

| ID | Status | Notes |
| --- | --- | --- |
| C1 | resolved | T1 builds the document with `buildTemplateDocument` (no imports, verified) from `catalog.json`; `build.js` is not imported; expected IDs are literals |

## Required changes

None.

## Suggestions

- `web/vitest.config.js` may restrict file access outside `web/` (`server.fs.allow`); the plan already tells the developer to report rather than import `build.js`. A quick check at the start of development saves a round trip.

## Decision

approved: development can start.
