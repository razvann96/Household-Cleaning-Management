---
task: removed-member-redirect
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: removed-member-redirect, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 each map to a step and a test (T1–T9); R4 also covers the 403 a removed member actually gets (`requireMember` runs first, `households.js:96`, `:112`) |
| One logical increment; existing behavior keeps working | pass | Leave from Settings keeps its path; T10 keeps the existing exit tests |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 80–95 lines in 7 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T7 mock location verified (`MembersSettings.spec.js:27`); `App.spec.js`, `http.spec.js`, `householdExit.spec.js` exist |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines; snippets only for the hook, the exit and the snackbar |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2 (flag in the store), VUE-3 (hook in `http.js`, no store import), VUE-5 (text match isolated in one constant, translated notice), TEST-3, TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | extends D196/D202; new decision flagged for task-doc-updates |
| No over-engineering | pass | one listener set, one in-flight promise; no event bus or options |
| Placeholders recorded, with what removes them | pass | none; closes TD-members-manage-ui-1, -F1, -F2 (all name this task) |
| Snippets correct and secure | pass | listeners run before the throw and cannot change the caller's error; `dropHousehold` removes the ID synchronously, so the own-Leave 403 hook and the dialog join one exit; prefix check excludes `/households/h20/…` and `/me` |
| Risks identified | pass | error-path hook, message-text coupling, forced replace, Firestore listeners |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- Step 3.1 records `onToday` but the reload condition reads "if the route is still `today`". From Settings the forced replace mounts `TodayView`, whose `onMounted` already loads the plan, so use `onToday && route is today && currentId` to avoid a second `GET /plan/today` and keep "Leave from Settings behaves as before" true.
- `watchRemoval` compares `path` with `/households/<id>` and `<id>/`; a path with a query directly on the base (`/households/<id>?…`) would not match. No such call exists today; a short comment is enough.

## Decision

Approved: development can start.
