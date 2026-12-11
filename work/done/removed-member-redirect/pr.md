---
task: removed-member-redirect
artifact: pr
branch: removed-member-redirect
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/59
---

# feat(removed-member-redirect): detect a member removed while the app is open

## Summary

A member who is removed from the current household while their app is open is now taken to Today of another household of theirs, or to onboarding if none is left, and an app-level snackbar tells them they are no longer a member. Before, they kept seeing "forbidden" errors until a reload, and their own Leave failed. Closes TD-members-manage-ui-1, -F1 and -F2.

## Changes

- `web/src/api/http.js`: `onApiError(listener)` hook (returns the unsubscribe); `send()` calls the listeners with `(error, path)` before it throws the same `ApiError`. No store import, so no cycle.
- `web/src/householdExit.js`: `exitHousehold` replaces with `force: true` (the guard runs even from Today) and reloads the plan when the exit started and ended on Today; new `NOT_MEMBER`, `exitRemoved` (one shared exit for concurrent 403s) and `watchRemoval`, which reacts only to the 403 "Not a member of this household" for a path under the current household.
- `web/src/stores/household.js`: `removedNotice` flag with `showRemovedNotice()` / `clearRemovedNotice()`.
- `web/src/App.vue`: registers `watchRemoval(router)` (unsubscribed on unmount) and shows the `removed-notice` snackbar outside `v-main`, so it appears on onboarding too.
- `web/src/components/MemberActionDialog.vue`: an own Leave answering 403 or 404 closes the dialog and joins `exitRemoved`, with no error.
- `web/src/views/TodayView.vue`: a Done error is skipped when the household changed during the request, and a shown message is cleared when the current household changes (test finding F1).
- `web/src/i18n/locales/members/{ro,en}.json`: `members.removedNotice`; gender-neutral Romanian texts for Remove and Make owner.
- Tests: `http.spec.js`, `householdExit.spec.js`, `MembersSettings.spec.js`, `App.spec.js`, `TodayView.spec.js`.
- No API change and no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (run in task-testing with Playwright on the emulators: owner Ana with Casa A, Bianca owning Casa B and member of Casa A, Cora member of Casa A only):

- Bianca on Today of Casa A, Ana removes her, Bianca presses Done: she lands on Today of Casa B with Casa B's plan, one notice, no error alert.
- Bianca rejoins and is on Rooms; Ana removes her; she opens a room: three 403s, one `GET /me`, one exit to Today of Casa B, one notice.
- Cora (English) on Settings, Ana removes her, Cora confirms Leave: onboarding with the English notice, dialog closed without an error.
- Round 1: a role 403 and the `PATCH /me` 403 start no exit.
- Browser console: only the expected 403 resource lines.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 3 | approved |
| Tests | `test-report.md`, round 2 | pass |

Results: API 251 passed, web 390 passed; lint and build clean.

## Tech debt

- None new. Closes TD-members-manage-ui-1 (removal detection), -F1 (Romanian wording) and -F2 (failed-Leave test).
- Review F4 (accepted as a known issue): an Undo or photo upload from the Today snackbar that hits the removal 403 can still show its error on the new household's Today; a later fix can apply the same `currentId` check.

## Follow-ups

- history-filters-ui: History item in the Room page's chore menu; the chip and `?choreId=` work from any URL.
- Known issue from review F4: apply the household-changed check to `TodayNotice`'s Undo and photo errors.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnyWtfbmtBrf4LeQHCk
