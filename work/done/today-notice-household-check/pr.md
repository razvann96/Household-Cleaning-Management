---
task: today-notice-household-check
artifact: pr
branch: today-notice-household-check
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/79
---

# fix(today): make the snackbar ignore a household change

## Summary

After a removal or a household switch, Today's snackbar (`TodayNotice`) no longer acts on or reports about the household that was left: no stale Undo or photo alert on the new household's Today, and the photo goes to the household that was current at the tap. The snackbar closes when the current household changes. Closes TD-removed-member-redirect-F4 and KI-removed-member-redirect-1.

## Changes

- `web/src/components/TodayNotice.vue`: Undo and Add photo capture `household.currentId` at the tap; the photo is uploaded to that household; a new `report(householdId, message)` helper emits the Undo error, "Photo added" and the photo error only while the current household is still the captured one (same pattern as `TodayView.onRecord`, D203)
- `web/src/views/TodayView.vue`: the existing `currentId` watch also closes the snackbar, so its Undo and Add photo cannot act for the household that was left
- `web/src/views/__tests__/TodayView.spec.js`: four new tests: Undo 403 that removes the member, a switch while the picker is open (upload to the old household, no message), upload 403 that removes the member, snackbar closed on a household change
- No API, data model, configuration or dependency change

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (two households for the signed-in member; a second browser for the owner):

- Record Done, switch household while the snackbar is open: the snackbar closes, no alert.
- Record Done, tap Add photo, switch household while the file chooser is open, pick an image: the photo lands on the first household's completion, no "Photo added" on the new household.
- Record Done, have the owner remove the member, tap Undo (or Add photo and pick): the app leaves the household and no Undo or photo error shows on the next household's Today.
- Without a household change, Undo, "Photo added" and the photo error behave as before.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new; closes TD-removed-member-redirect-F4

## Follow-ups

- None
