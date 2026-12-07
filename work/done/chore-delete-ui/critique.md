---
task: chore-delete-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chore-delete-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 3, T3, manual 2; R2 Step 2, T4, manual 2 (jsdom fires no `after-enter`); R3 Steps 1, 4, T1, T4; R4 Step 1, T1, T5; R5 `pending` guard, T2, T6; R6 Step 5, T3, `locales.spec.js` |
| One logical increment; existing behavior keeps working | pass | the four edit tests (lines 330, 344, 361, 401 confirmed) change only to open the menu, as R1 changed (TEST-7); `ChoreRow.spec.js` does not use `edit-chore` or `editLabel`, the only user of `editLabel` is `ChoreRow.vue` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 130 lines in 6 production files (dialog about 75), no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 6 new tests, each tied to a requirement; T2 and T6 protect data (R5); commands and manual checks given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 160 lines; one snippet (the store action) |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2 (writes through the store), VUE-3 (`del` from `http.js`), VUE-5 (keys in both locales, glyph `aria-hidden`), VUE-6 (44 × 44 activator, 44 px items), TEST-3, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | menu as D89, dialog as D92, completions kept (D61); `RoomView.vue` untouched |
| No over-engineering | pass | no shared delete dialog, no new abstraction; removing the unused `editLabel` keeps the locales clean |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `del` exists and every failure in `request` is an `ApiError`; `countChores(roomId, -1)` exists in `rooms.js`; the room is read before the request and the count drops only for a known chore; `rooms.actions.delete`, `rooms.delete.cancel` and `rooms.chore.edit` exist; the `RoomView.spec.js` mock already has `del`, `chores.spec.js` needs it added (Step 6.1) |
| Risks identified | pass | stale overlay content (tests use the first row; `enableAutoUnmount` clears between tests), glyph size, last-chore delete |

## Required changes

None.

## Suggestions

- After a successful delete the menu's activator is gone with its row, so the dialog cannot return the focus to it and it falls to `<body>`. Consider adding a step to manual check 2 to see where the focus lands, and record it in `dev-log.md` or `KNOWN_ISSUES` if it is lost; moving the focus is not required by the scope.
- In T4, "`get` was called 3 times" depends on the load making exactly three requests (rooms, chores, household); a short comment in the test naming them keeps it readable.

## Decision

Approved: development can start.
