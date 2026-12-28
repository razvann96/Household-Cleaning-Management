---
task: validation-on-blur
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: validation-on-blur

## Increment 1: plan steps 1-3 (names, chore title and minutes, tests)

- Commit: `bb1afa9` feat(validation-on-blur): check name, title and minutes fields on blur
- Changes:
  - `RoomFormDialog.vue`, `ApplianceFormDialog.vue`, `OnboardingView.vue`: `checkName()` shared by `@blur` and `submit()`, same error key as before.
  - `ChoreFormDialog.vue`: `checkAll()` shared with `submit()`; `checkField(field)` merges one field's entry on blur of title and minutes.
  - `RoomView.spec.js`, `OnboardingView.spec.js`: blur tests.
- Decisions: `checkField` uses the critique's suggested form (copy, delete, add), so no unused variable and one `checkAll()` call.
- Tests: T1+T2 (room name blur shows, typing keeps, blur clears, no request), T3 (appliance 61 chars), T4 (onboarding empty name), T5 (minutes 0: only minutes error, title clean), T6 (new dialog title blur: title error only, section closed, reopening is clean); T7 are the existing Save tests, still passing.
- Review focus: `checkField` merge; `@blur` reaches the input in Vuetify (T1 confirms, no fallback needed).
- Deviation from the plan: one commit for all three steps instead of one per step, because the specs mix the steps' tests; the tests passed at that commit.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 542 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |

## Notes for testing

- Web only. Open a room dialog, an appliance dialog, the chore dialog or the onboarding form, focus the name/title/minutes field and tab away with an invalid value: the field's message appears at once; Save is unchanged.
