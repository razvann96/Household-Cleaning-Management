---
task: ui-ux-polish
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: ui-ux-polish, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 2/T2, R2 Step 3/T1, R3 Steps 4, 6, 7/T3, T4, R4 Step 8/T5, T6, R5 Steps 6–8/T4–T6, R6 Steps 6, 9/T3, R7 Step 8/T5, R8 Step 5/T7 |
| One logical increment; existing behavior keeps working | pass | UI only; `svgIcon` component icons bypass the default set (`useIcon` returns `VComponentIcon` for non-strings), so the navigation and check-off checkbox (`TodayView.spec.js:697`, `App.spec.js:122`) are unaffected; T8 reruns every spec |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 220–250 production lines; 10 code files plus the locale pair (11 files read literally, "about 10" per `AGENTS.md`), with a stated fallback (drop `RoomChores`). One runtime dependency, `@mdi/js`, as the scope chose |
| Testable: essential tests mapped to requirements, commands given | pass | one to three checks per requirement; unit, lint, build and a manual 360 px pass |
| Concise: under about 200 lines, snippets only for critical parts | pass | 184 lines; snippets only for `iconOf` and `needOf` |
| Follows `docs/standards/` (rule IDs) | pass | TEST-4 factory kept, VUE-5 texts in both locales, VUE-6 44 px targets unchanged, decorative icons `aria-hidden` |
| Consistent with `docs/ARCHITECTURE.md` | pass | D32 and D108 changes named for task-doc-updates; KI-today-room-checkoff-1 closed |
| No over-engineering | pass | one plain module; exported maps only serve T1 |
| Placeholders recorded, with what removes them | pass | none needed; gestures split to `ui-gestures` |
| Snippets correct and secure | pass | checked: all 45 `@mdi/js` names exist in 7.4.47 `mdi.d.ts`; `createIcons` merges the user's `sets` over `genDefaults()`, so the `svg:`-prefixed `mdi-svg` aliases still resolve; raw path strings go to `defaultSet` `mdi` (`VSvgIcon`); `Object.hasOwn` guards prototype keys; catalog keys (9/15/10) match the maps; plan items carry `action` (`api/test/plan-api.test.js:35`); RO two-form plural gives index 0 for 1 and 1 for more |
| Risks identified | pass | global icon set, missing names, loading spinner, warning-edge contrast |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- Step 8: on both ⋮ buttons the bare `icon` attribute must become `:icon="UI_ICONS.menu"`, not stay beside it (a duplicate attribute is a template compile error).
- T7: assert the icon's presence, `aria-hidden` and that `wrapper.text()` is unchanged; asserting the 48 px size adds little.
- R8 loading: keeping the spinner as that state's icon is reasonable; record it in `dev-log.md` so the review does not reopen it.

## Decision

Approved: development can start.
