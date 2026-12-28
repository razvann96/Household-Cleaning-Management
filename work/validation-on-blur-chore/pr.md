---
task: validation-on-blur-chore
artifact: pr
branch: validation-on-blur-chore
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/87
---

# feat(validation-on-blur-chore): check days and first due day fields on blur

## Summary

The chore dialog now shows the error of the "Every N days" field and of the "More options" first-due-day field as soon as the user leaves the field, not only after Save. It finishes the on-blur validation series (D238, D239). Same rules and messages as Save; no new dependency or translation key.

## Changes

- `web/src/components/ChoreFormDialog.vue`: the two fields' blur events call the existing `checkField(field)`; a blur touches only that field's error.
- `web/src/components/ChoreRepeatFields.vue`, `web/src/components/ChoreMoreOptions.vue`: emit `blur` from the "Every N days" and first-due-day inputs.
- `web/src/views/__tests__/RoomView.spec.js`: tests for the blur checks, the other fields' errors staying untouched and the hidden-field case.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
npm --prefix web run build
npm --prefix web run lint
```

Manual (done in headless Chromium, ro-RO): in a room, add a chore with Repeat "after N days", type `0` and leave the field: the error shows without Save; a past first due day shows its error on blur; an empty one shows none.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None
