---
task: validation-on-blur-chore
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: validation-on-blur-chore

## Increment 1: plan steps 1-4 (events, wiring, tests)

- Commit: `f0e783d` feat(validation-on-blur-chore): check days and first due day fields on blur
- Changes:
  - `web/src/components/ChoreRepeatFields.vue`: `defineEmits(["check"])`; `@blur` on the "Every N days" field emits `check`
  - `web/src/components/ChoreMoreOptions.vue`: `defineEmits(["check"])`; `@blur` on the due-day field emits `check`
  - `web/src/components/ChoreFormDialog.vue`: `@check` on both children calls `checkField('everyDays')` / `checkField('dueOn')`
  - `web/src/views/__tests__/RoomView.spec.js`: three tests
- Decisions: the four plan steps are one commit, because the events and their wiring only work together.
- Tests: T1 days error on blur, title error stays, valid value clears only the days error; T2 due day checked on blur only, an empty day is valid, typing does not check (uses `fixToday()`); T3 Repeat "once" shows no days error. T4 is the existing Save tests, which still pass.
- Review focus: `blur` on the `type="date"` field works in jsdom; a real browser's date picker was not tried.
- Deviation from the plan: none.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 548 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |

## Notes for testing

- In the chore dialog, set Repeat to "after N days", type 0 in the days field and leave it; open "More options", pick a past day and leave the field. Check the date field in a real browser, since the date picker may blur differently there.
