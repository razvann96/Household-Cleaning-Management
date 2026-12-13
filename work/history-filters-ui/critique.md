---
task: history-filters-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: history-filters-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 mapped to steps and T1–T8; R3's chore pair covered by `applyFilter` replacing the whole query |
| One logical increment; existing behavior keeps working | pass | unfiltered paths stay byte-identical (`pagePath` with no filter and no cursor); existing tests kept (T9) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~170–200 production lines in 8 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement, the mount-helper change described; `pageRequests()` must be widened for T4's `?roomId=k&after=` path (left to development) |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets only for the path helper, the watch and `withCurrent` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2, VUE-5, VUE-6, SEC-9 (values encoded) respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | URL as the only source with `router.replace` mirrors ChoresView (D119); one filter (D116); chore copy (D61) |
| No over-engineering | pass | `FILTER_KEYS` export is small; no extra layer |
| Placeholders recorded, with what removes them | pass | none; TD-history-infinite-scroll-1 removed |
| Snippets correct and secure | fail | C1: `load(next = null)` shadows the store's `next` ref |
| Risks identified | pass | route-leave watch, failed option loads, malformed ID, chip title while loading |

Verified against the code: `history.js` (`next` ref, `generation`, both paths), `HistoryView.vue` (state chain, `onMounted(load)`, TODO line), `ChoreRow.vue` (router-free, `edit`/`delete` emits), `RoomChores.vue` (only handler of row events), route name `history`, exported `routes`, `nav.history` in both locales, `rooms.load()` / `members.load()` shapes and failure states, `RoomView` loading chores on mount, the completion's `chore: { id, title }` copy.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 1 | `load(next = null)` names its parameter `next`, the same name as the store's cursor ref; inside `load()`, `next.value = page.next` would then write to the filter argument (a `TypeError` on `null` for every unfiltered load) and the cursor would never be set, breaking R5 and the existing infinite scroll | Name the parameter something else, e.g. `load(nextFilter = null)` or `load(wanted = null)`, and say so in the Interfaces line |

## Suggestions

- In `HistoryFilters`, the members load repeats `GET /households/:id`, which the history store already makes; acceptable, but a comment saying why the members store is used (names, VUE-2) helps the reviewer.
- T4: mention that `pageRequests()` in `HistoryView.spec.js` filters on `${FIRST}?after=` and needs a filter-aware variant.

## Decision

changes-requested: run task-planning again for C1.
