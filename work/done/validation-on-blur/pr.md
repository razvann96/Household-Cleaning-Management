---
task: validation-on-blur
artifact: pr
branch: validation-on-blur
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/85
---

# feat(validation-on-blur): check name, title and minutes fields on blur

## Summary

A user who leaves a name, title or minutes field in a dialog or on the onboarding page now sees its error at once, not only after pressing Save. Slice 1 covers the room, appliance and onboarding name fields and the chore title and minutes; the settings forms follow.

## Changes

- `RoomFormDialog.vue`, `ApplianceFormDialog.vue`, `OnboardingView.vue`: `checkName()` shared by `@blur` and `submit()`, same rule and message as Save.
- `ChoreFormDialog.vue`: `checkAll()` shared with `submit()`; `checkField(field)` checks only the blurred title or minutes field.
- `RoomView.spec.js`, `OnboardingView.spec.js`: blur tests (show, clear, no request, typing keeps the error, reopening is clean).
- No new dependency, message or API change.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual: open a room, appliance or chore dialog, or the onboarding form; focus the name, title or minutes field and tab away with an invalid value. The message appears at once; Save behaves as before.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- validation-on-blur-settings: blur checks for the settings forms, the chore repeat fields and "More options".
