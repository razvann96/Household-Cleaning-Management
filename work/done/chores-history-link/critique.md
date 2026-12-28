---
task: chores-history-link
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: chores-history-link, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 by T1–T3 on `ChoresView`; R4 by T4 and the existing hold-menu test (T5, `ChoreRow.spec.js`). |
| One logical increment; existing behavior keeps working | pass | Overview mode only; the Room page row and its menu are untouched. |
| Within the increment budget (files, lines, dependencies) | pass | 1 production file, about 15 lines, no dependency. |
| Testable: essential tests mapped to requirements, commands given | pass | Test commands are given. The 44 px height is left to task-testing, since jsdom does not compute scoped CSS. |
| Concise: under about 200 lines, snippets only for critical parts | pass | About 100 lines. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-6 (44 px target) is cited and met. |
| Consistent with `docs/ARCHITECTURE.md` | pass | Web only, existing `history` route and `choreId` query. |
| No over-engineering | pass | One link, one shared class. The `.room-link` → `.detail-link` rename is a rename, not a new abstraction. |
| Placeholders recorded, with what removes them | pass | None needed. |
| Snippets correct and secure | pass | `RouterLink` is already imported. `nav.history` exists in RO and EN. `UI_ICONS.history` is already used by the menu. The `history` route is in `routes`, which `ChoresView.spec.js` already uses. |
| Risks identified | pass | Wrapping on narrow rows is covered by `flex-wrap` and a 360 px check. |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- T3 (RO label) needs a second mount with `createAppI18n("ro")`; `mountView` hardcodes `"en"`. A small locale parameter on `mountView` is enough.
- T2: the History route may be lazy-loaded. After the click, use the file's `settle`-style wait (`await router.isReady()` plus `flushPromises`) before asserting `currentRoute`.
- Merge T1 and T3 into the existing "lists every chore once" test only if it stays readable; separate tests are also fine.

## Decision

approved: development can start.
