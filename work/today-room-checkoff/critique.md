---
task: today-room-checkoff
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: today-room-checkoff, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | fail | R1–R10 covered; R11's 44 px is not met by the planned checkbox and toggle (C1) |
| One logical increment; existing behavior keeps working | pass | `undo` keeps its behavior through `remove`; Done, ⋮ actions and their Undo unchanged |
| Within the increment budget (files, lines, dependencies) | pass | 6 production files; own estimate ~270–300 code lines (dialog ~170, helpers ~50, store ~35, view ~25) plus ~40 JSON; no dependency. Tight; the planned fallback (Undo all split off, TD-1) is sound |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T12 cover R1–R11, 1–3 per requirement; commands and the 360 px manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 216 lines, slightly over; snippets limited to `roomNotice`, the store actions and `save` |
| Follows `docs/standards/` (rule IDs) | fail | VUE-6: see C1. VUE-2, VUE-5, VUE-7, TEST-7 respected |
| Consistent with `docs/ARCHITECTURE.md` | pass | store owns the write and the refresh (D102); snackbar with Undo (D105); room names from the chores' copies (DATA-8) |
| No over-engineering | pass | pure helpers are small and each serves a requirement |
| Placeholders recorded, with what removes them | pass | none; the conditional TD-1 is described |
| Snippets correct and secure | pass | verified: answer `{ completions, chores, skipped }` with `skipped` = already-recorded IDs (`api/src/db/households.js:537`); completions carry `id` and `chore.id`; minutes split over done only (`api/src/completions.js:78`); `ApiError.fields` exists (`web/src/api/http.js:14`) |
| Risks identified | pass | `skipped` naming, sequential DELETEs, view size, shared chores store |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 3 (rows) | R11 and VUE-6 need 44 px controls, but a Vuetify `v-checkbox` is 40 px (`--v-selection-control-size: 40px`), and a `v-btn-toggle` with `density="comfortable"` has a fixed 40 px group height that clips `min-height="44"` buttons. The manual 360 px check would fail. | State how each control reaches 44 px: e.g. the checkbox with a class or style that sets `--v-selection-control-size: 44px` (or a 44 px `min-height` on its row), and the toggle as in `ChoreMoreOptions.vue:87` (`class="flex-wrap h-auto"`, `role="group"`, no `comfortable` density), with `min-height="44"` on each button. |

## Suggestions

- Show the due chip only with `v-if="chore.due"`, as `ChoreRow.vue:52`: never-due chores have `due: null` (`api/src/routes/households.js:70`).
- Use `ChoreRow`'s `DUE_COLORS` (with `upcoming`) rather than `PlanRow`'s, since the dialog lists not-due chores too.
- `parseMinutes`: test the trimmed text against `/^\d+$/`, not only the empty check.
- In T8, the dialog's chores GET and the plan GET share the `get` mock: route the mock by path (`mockImplementation`) so the order of the requests does not matter.

## Decision

changes-requested: run task-planning again for C1.
