---
task: chores-list-filters
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-list-filters, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 each mapped to a step and a test (T1–T8) |
| One logical increment; existing behavior keeps working | pass | `setCriteria` already spreads `route.query`; the empty branch stays on the unfiltered list; T9 |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 5 production files, about 230–260 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T5 now asserts `role` and `aria-pressed` before and after the click |
| Concise: under about 200 lines, snippets only for critical parts | pass | 179 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-6 targets and chip state; JS-8 one-way binding with a new object; VUE-5 texts; VUE-1 view size (68 → ~110 lines) |
| Consistent with `docs/ARCHITECTURE.md` | pass | URL-only state and `router.replace` (D119, D211); "No longer available" (D212) |
| No over-engineering | pass | one pure module, one component; no store, no API change |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | the chip snippet reads correctly: explicit `:value`, `role`/`aria-pressed` fall through to the chip root |
| Risks identified | pass | click order, `pool` vs uid, shared `history.filter.*` keys, view size |

Verified in the code: Vuetify 4.3.6 `VChip.js` sets `tabindex` and `onKeydown` on a clickable chip but no `role` or `aria-pressed`, and does not disable attribute fallthrough; `aria-pressed` toggles exist in `AppearanceSettings.vue`, `LanguageSwitcher.vue`, `OnboardingView.vue`; the test files `ChoresView.spec.js`, `HistoryView.spec.js`, `locales.spec.js`, `choreSort.spec.js` exist.

## Previous required changes

| ID | Status | Notes |
| --- | --- | --- |
| C1 | resolved | Step 2 gives each chip `role="button"` and `:aria-pressed`; T5 asserts both states; the deferral note is gone |

## Required changes

None.

## Suggestions

- Risks: a stray blank line splits the first bullet from the rest; cosmetic.
- T5 checks many things in one test; if it grows hard to read in development, split the chip/`aria-pressed` part from the assignee part.

## Decision

approved: development can start.
