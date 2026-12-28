---
task: validation-on-blur-settings
artifact: pr
branch: validation-on-blur-settings
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/86
---

# feat(validation-on-blur-settings): check settings fields on blur

## Summary

A member who leaves a weekday-minutes field (Settings > Preferences), or the digest time or quiet-hours From/To field (Settings > Notifications), now sees that field's error at once, not only after Save. Slice 2 of the blur validation started by `validation-on-blur`; the dialogs were slice 1.

## Changes

- `web/src/components/MemberPreferencesForm.vue`: `checkField(day)` reuses `checkForm` and merges only the blurred day's entry; `@blur` on each minutes field.
- `web/src/components/DigestScheduleForm.vue`: `checkField(field)` reuses `checkSchedule`; `@blur` on digest time, From and To. `quietHours` (From equal to To) and API errors stay Save-only.
- `web/src/views/__tests__/SettingsView.spec.js`, `web/src/components/__tests__/DigestScheduleForm.spec.js`: blur tests.
- No new message, translation key, API change or dependency. Save is unchanged.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
npm --prefix web run lint
```

Manually, in Settings: type `601` in a weekday's minutes and tab away (error shows, no request); empty the digest time or the To field and tab away (only that field's error); set From equal to To and tab away (no `quietHours` error until Save).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- validation-on-blur-chore: the same on blur for the chore repeat fields and the "More options" due day.
