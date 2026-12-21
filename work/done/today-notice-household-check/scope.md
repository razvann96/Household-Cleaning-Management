---
task: today-notice-household-check
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: today-notice-household-check
roadmap_item: new
---

# Scope: Today's snackbar ignores a household change

## Goal

After a removal or a household switch, Today's snackbar (`TodayNotice`) no longer acts on or reports about the household that was left: no stale alert on the new household's Today, no Undo or photo sent to the wrong household. Closes TD-removed-member-redirect-F4 and KI-removed-member-redirect-1 (follow-up `today-notice-household-check`).

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | An Undo error is not shown when the household changed during the request | Given a notice open, when Undo fails with a 403 that changes `currentId` (removal exit), then Today shows no Undo error alert. |
| R2 | A photo upload's error or success is not shown when the household changed after the tap | Given Add photo tapped, when `currentId` changes before the upload settles, then neither the photo error nor "Photo added" is shown. |
| R3 | The photo is uploaded to the household that was current at the tap | Given Add photo tapped in household A, when the member switches to B while the picker is open, then the PUT goes to A's completion path. |
| R4 | The snackbar closes when the current household changes | Given the snackbar open, when `currentId` changes (switch or removal exit), then the snackbar closes, so its Undo and Add photo cannot be tapped for the old household. |
| R5 | Unchanged behaviour without a household change | Given no household change, when Undo or an upload fails or the upload succeeds, then the same alerts as today are shown. |

## Out of scope

- Done, Skip, Postpone and the room check-off (Done already has the check in `TodayView.onRecord`).
- History's photo actions and other pages' error handling.
- An Undo already in flight when a switch (not a removal) happens: it finishes against the household it was sent to and its error, if any, is skipped (R1).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Check inside `TodayNotice` (capture `household.currentId` at tap, compare before each emit) | Same pattern as `onRecord`; one component; R3 needs the captured ID anyway | — | chosen |
| Check in `TodayView`'s `@message` handler | One place | The view cannot know which household an emit belongs to without the ID in the payload | rejected |
| Close the snackbar from `TodayView`'s existing `currentId` watch | Reuses the watch that already clears `message` | — | chosen (R4) |

Sources: no new technology; Vue 3 `watch` and the existing `removed-member-redirect` pattern (D203).

## Constraints and assumptions

- A removal's 403 changes `currentId` inside the request, before the caller's catch runs (removed-member-redirect, F3).
- `uploadPhoto(householdId, …)` already takes the household ID; `plan.undo` reads the current household at call time.
- Web only, no API change, no new dependency.

## Impact

- Code areas touched: `web/src/components/TodayNotice.vue`, `web/src/views/TodayView.vue`; tests in `TodayView.spec.js` or a new `TodayNotice` spec.
- Blast radius: low; Today's snackbar only.
- Increment budget: fits (about 15 production lines, 2 files).

## Follow-ups

- None

## Open questions

- None
