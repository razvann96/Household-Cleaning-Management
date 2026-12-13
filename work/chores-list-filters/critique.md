---
task: chores-list-filters
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: chores-list-filters, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 each mapped to a step and a test |
| One logical increment; existing behavior keeps working | pass | `setCriteria` already spreads `route.query`; the empty branch stays on the unfiltered list |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 5 production files, about 220–260 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T7 new, T8–T9 existing; fixtures and the `$emit` pattern exist in `HistoryView.spec.js` |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 170 lines; snippets only for parse/format/filter and the view wiring |
| Follows `docs/standards/` (rule IDs) | fail | VUE-6 targets covered; the due chips' selected state is not exposed to assistive technology (C1) |
| Consistent with `docs/ARCHITECTURE.md` | pass | URL-only state and `router.replace` as D119/D211; "No longer available" as D212; the in-branch bar is explained |
| No over-engineering | pass | one pure module, one component; no store, no API change |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `parseFilters`/`withFilters`/`filterChores` read correctly; `withFilters` drops bare keys; no user input reaches HTML |
| Risks identified | pass | click order, `pool` vs uid, view size |

Verified in the code: `choreSort.js` (`parseSort` first-value rule), `ChoresView.vue` (`setCriteria`, state chain), `HistoryFilters.vue` (`withCurrent`, clear-icon CSS), `stores/chores.js` (`members` uid → `{ name, role }`), `stores/auth.js` (`user.uid`), `ChoreSortBuilder.vue` (`useId` caption), locale keys `rooms.due.*`, `rooms.chore.form.pool`, `history.filter.unknown|noName`; Vuetify 4.3.6 `VChipGroup` has `multiple`, `filter`, `column`.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 2 (Due), Tests T5 | In Vuetify 4.3.6 a chip in a group renders as a `span` with `tabindex="0"` and Enter/Space handling, but no `role` and no `aria-pressed` (`VChip.js`): a screen reader announces neither a toggle nor whether Overdue/Today/… is on. The check icon is the only state cue, and the plan defers the question to task-development | Decide it in the plan: give each due chip `role="button"` and `:aria-pressed="filters.due.includes(state)"` (or an equivalent native button), and have T5 assert `aria-pressed` before and after the click. Remove the "verified … in task-development" note. Reason: R8 (an accessible control), VUE-6; WCAG 4.1.2 name, role, value |

## Suggestions

- Step 2: write the chip group as `:model-value="filters.due"` with `@update:model-value="(due) => (filters = { ...filters, due })"` and say so; "whose model is `filters.due`" reads like `v-model="filters.due"`, which would change the parsed object in place and emit nothing (JS-8).
- Step 2: give each `v-chip` an explicit `:value="state"`; without it the group selects by index.
- Step 1/3: `NO_FILTERS` frozen and then copied with `due: []` is two steps for one constant; `withFilters(route.query, { room: null, assignee: null, due: [] })` or a plain constant that is only read would do.
- Locale keys: reusing `history.filter.unknown|noName` on the Chores page couples two pages' texts; acceptable, but a later rewording of History would change Chores too.

## Decision

changes-requested: run task-planning again for C1.
