---
task: chores-crud-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chores-crud-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 each map to a step and a test (T1–T10); R9 by moving `RoomView.vue:160-169` (204 → ~195 lines, checked) |
| One logical increment; existing behavior keeps working | pass | web only; API unchanged; the only changed test (`ChoreRow.spec.js:31`) is the one whose requirement R8 replaces (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass, by user decision | 9 files, no dependency; my estimate ~360–390 production lines (the dialog is likelier ~190 than ~175), over "about 300"; the user accepted the overage on 2026-12-07 (see Decision) |
| Testable: essential tests mapped to requirements, commands given | pass | one success test per requirement plus the 409 and 400-field cases (R7); `chores.spec.js` and `RoomView.spec.js` exist; `mockApi` change noted |
| Concise: under about 200 lines, snippets only for critical parts | pass | 206 lines; snippets only for the diff, due order and submit |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1/2/3/5/6/7, JS-1/3/8/9, TEST-3/7 cited and respected in the snippets |
| Consistent with `docs/ARCHITECTURE.md` | pass | dialog pattern of D88; store writes like `rooms.js`; due order matches `byNextDueAt` (`api/src/db/households.js:751`, D28) |
| No over-engineering | pass | no new layer; sentinel only as a fallback |
| Placeholders recorded, with what removes them | pass | none new; TD-rooms-chores-views-3 partly and TD-appliance-delete-ui-F1 fully resolved, both exist in `docs/TECH_DEBT.md` |
| Snippets correct and secure | pass | checked against `api/src/validation/chores.js` (limits, `Object.hasOwn`, PATCH checks only present fields), `routes/households.js` (201/200 with `withDue`, 409, 404, 400 `fields`), `http.js` (`fields` `{}` except on 400), Vuetify `list-items.js:100` and `VSelect.js:129` (null item) |
| Risks identified | pass | store import cycle, dialog inside the `v-else` branch, departed assignee, string numbers |

## Required changes

None.

## Suggestions

- `newChoreBody` must trim the title (the API stores it trimmed); `choreChanges` compares `next.title` with the stored title, so an untrimmed body would send a PATCH for a trailing space. State it in the helper's JSDoc or test it in T2.
- For a fixed chore, `newChoreBody` would build an elastic recurrence from the default `everyDays`; harmless because `choreChanges` drops it, but let `checkForm` check `everyDays` only when `repeat === "elastic"`.
- `ChoreFormDialog.vue` is the file most likely to pass ~200 lines (VUE-1); if it does, move the assignee item list or the API-field mapping into `choreForm.js` rather than adding a sub-component.
- T9 holds two behaviors (409 and 400 field); two `it` blocks keep the names descriptive (TEST-6).

## Decision

Approved: development can start. The plan's size (~360 production lines against "about 300") exceeds the increment budget; the user accepted the overage without a split on 2026-12-07 (recorded in `plan.md`, Size), because the design is already the smallest that meets R1–R9 and a split would only separate edit from add.
