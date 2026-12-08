---
task: chores-multi-sort
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-multi-sort, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 → T5; R2 → T9; R3–R5 → T1–T3; R6 → T7; R7 → T4, T6, T7; R8 → T4; R9 → T8 |
| One logical increment; existing behavior keeps working | pass | New page; `ChoreRow` change is opt-in (`overview` defaults to `false`), Room page and store order unchanged |
| Within the increment budget (files, lines, dependencies) | pass | My estimate: 10 production files, ~280–310 lines (builder ~90, view ~70, sort ~55, locales ~45), no dependency. At the limit: no room for an 11th file |
| Testable: essential tests mapped to requirements, commands given | pass | 4 unit + 4 view tests + the App shell update; commands from `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 211 lines; only the comparator and the view script are spelled out |
| Follows `docs/standards/` (rule IDs) | pass | JS-3 (query may be array), JS-8 (copy before sort, new arrays in the builder), VUE-1, VUE-4, VUE-5, VUE-6 (44 px, 360 px), TEST-7 (App.spec change stated) |
| Consistent with `docs/ARCHITECTURE.md` | pass | Client-side over the whole list (D28), no Vuetify built-in icons (D32), loading/error/empty pattern of `HistoryView.vue` |
| No over-engineering | pass | Optional `locale` argument is needed for R5; the bottom-nav CSS rule is needed for five items at 360 px |
| Placeholders recorded, with what removes them | pass | None new; TD-today-room-checkoff-F2 left open for a stated budget reason |
| Snippets correct and secure | pass | `compareBy` keeps missing values last before the flip (R4); `Intl.Collator` once per call; Vuetify's rule is `.v-bottom-navigation .v-bottom-navigation__content > .v-btn { min-width: 80px }`, so the scoped rule on `.nav-link` (scope id on the `v-btn` root) overrides it |
| Risks identified | pass | Bottom-nav width, router-less `ChoreRow`, collation |

## Required changes

None.

## Suggestions

- `App.spec.js` line 261 (profile-error test) also expects four sidebar links; the Context lists only lines 96, 103 and 140. Update it with the others and name it in `dev-log.md` (TEST-7).
- In `ChoreRow.vue`, import `RouterLink` from `vue-router` instead of relying on the global registration: the compiled template resolves a global component on every render, even under `v-if`, so `ChoreRow.spec.js` (no router) would log "Failed to resolve component: RouterLink".
- The budget is at 10 files: if the builder grows, shorten the view rather than adding a helper file.

## Decision

Approved: development can start.
