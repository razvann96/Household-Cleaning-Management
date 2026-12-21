---
task: member-preferences-form
artifact: pr
branch: member-preferences-form
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/78
---

# refactor(settings): extract the member preferences form from SettingsView

## Summary

Moves the member preferences section of `SettingsView.vue` (its state, save and retry logic, template and scoped `.day-row` CSS) into a new `MemberPreferencesForm.vue`. The view drops from 283 to 104 lines, back under VUE-1's "about 200 lines", which closes TD-member-settings-ui-F1. A refactor with no visible change: same texts, `data-testid`s, states and responsive layout.

## Changes

- `web/src/components/MemberPreferencesForm.vue` (new, 194 lines): the heading, loading and error states with Retry, the day rows, the budget error, Save, "Saved" and the save error. It reads the household and auth stores itself (VUE-2), like `AwayPeriodSettings.vue` and `DigestSettings.vue`. Multi-root, no wrapper, so the DOM is unchanged. The code is moved verbatim (`git diff main --color-moved` shows it), including the `watch` with `immediate: true` that fills the form only on load, so unsaved edits survive a language change.
- `web/src/views/SettingsView.vue` (283 → 104 lines): the `<section class="mb-6" data-testid="preferences">` now holds only `<MemberPreferencesForm />`; the moved code, its imports and the scoped CSS are removed.
- No API, data model, configuration or dependency change. About 376 changed lines in 2 files, over the ~300 guideline only because moved lines count twice (accepted on 2026-12-18).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

`SettingsView.spec.js` passes unedited (`git diff --stat main -- web/src/views/__tests__` is empty). Manual checks on `/settings` with the emulators and seeded data:

- The preferences section: 7 day rows Monday first; a value of 700 shows the budget error with no request; turning Sunday off and saving sends one `PATCH /api/me` with all seven days and shows "Saved"; the value is kept after a reload.
- Edit Monday's minutes without saving, then switch to EN: the texts change and the edit stays.
- A save forced to fail shows the translated error and keeps the edits; a failed profile load shows "Try again", and the form returns after it.
- At 360 px the day rows stack; from 600 px they are on one line; no horizontal scroll.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None introduced. Resolves TD-member-settings-ui-F1.

## Follow-ups

- None. Known issue: `api/test/seed-demo.test.js` hung once again in the first API run (the rerun passed 263/263); not caused by this task.
