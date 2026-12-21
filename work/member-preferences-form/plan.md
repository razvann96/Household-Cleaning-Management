---
task: member-preferences-form
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Extract the member preferences form from SettingsView

## Summary

Move the member preferences section of `SettingsView.vue` (its state, `save`, `retry`, template and scoped `.day-row` CSS) into a new `MemberPreferencesForm.vue`. The component reads the household and auth stores itself, as the other Settings sections do (VUE-2). The `<section data-testid="preferences">` stays in the view and the child is multi-root (no wrapper), so the DOM, texts and `data-testid`s are unchanged and `SettingsView.spec.js` passes unedited. VUE-1 drives the split; TD-member-settings-ui-F1 is closed.

## Context

- `web/src/views/SettingsView.vue` (283 lines): preferences state and logic at lines 32–88, the section at 120–208, scoped `.day-row` CSS at 261–283. `BaseState`, `reasonOf`, `reasonOfStatus`, `useAuthStore` and `watch` are used only by the preferences.
- `household` stays in the view: the `appearance` and `away` sections use `household.state`.
- `AwayPeriodSettings.vue`, `DigestSettings.vue`: precedent for a multi-root Settings section that starts with its own `<h2>` and reads the store itself; the view wraps it in a `<section data-testid=…>`.
- `SettingsView.spec.js` mounts the full tree with no stubs and finds `section` elements and `data-testid`s (for example the section order at line 310), so keeping the `section` in the view keeps them.
- Scoped CSS: in a multi-root component, every root and child component root gets the scope attribute, so `.day-row .v-text-field` matches as it does now.
- `docs/TECH_DEBT.md`: TD-member-settings-ui-F1 names this fix; there is no `TODO` for it in code.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/MemberPreferencesForm.vue` | create | heading, loading, error with Retry, the day rows, budget error, Save, "Saved", save error; the form state and the `.day-row` CSS |
| 2 | `web/src/views/SettingsView.vue` | modify | mount `MemberPreferencesForm` in the `preferences` section; drop the moved code, imports and CSS |

## Steps

### Step 1. Create `MemberPreferencesForm.vue`

- Header comment (first line of the script): "The member preferences section of Settings: the days and time budget of the signed-in member, saved with one PATCH /api/me."
- Script, moved as it is from `SettingsView.vue`:
  - imports: `ref`, `watch` from `vue`; `useI18n`; `reasonOf`, `reasonOfStatus` from `@/apiErrors.js`; `BaseState`; `DAYS`, `apiFieldErrors`, `checkForm`, `setAvailable`, `toBody`, `toForm` from `@/memberPreferences.js`; `useAuthStore`, `useHouseholdStore`;
  - `const { t } = useI18n();`, `auth`, `household`;
  - lines 32–88: `form`, `errors`, `saveReason`, `pending`, `saved`, the `watch` with `immediate: true` and its comment, `errorText`, `dayName`, `toggle`, `save`, `retry`, with their comments (R2 of the scope: the watch must stay the only place that fills the form on load).
- Template: lines 121–207 of `SettingsView.vue` as they are (the `<h2>`, then the `BaseState` / error `<template>` / `<form>` chain), as several root nodes, no wrapper element and no `section`.
- Style: the `<style scoped>` block (lines 261–282) with its VUE-6 comment, unchanged.

### Step 2. Use it in `SettingsView.vue`

- Delete lines 32–88 (preferences state and functions), the `<style scoped>` block and the section's content (lines 121–207).
- Imports: remove `watch` from the `vue` import (keep `onMounted`, `ref`), the `@/apiErrors.js` line, `BaseState`, the `@/memberPreferences.js` block, `useAuthStore` and `const auth`; add `import MemberPreferencesForm from "@/components/MemberPreferencesForm.vue";` in alphabetical order (after `InviteLinks`, before `MembersSettings`).
- The section becomes:

```vue
<section class="mb-6" data-testid="preferences">
  <MemberPreferencesForm />
</section>
```

- Everything else (New household link, Appearance, Away, Notifications, Members, Invites, App, Account data, system status and its `onMounted`) stays as it is.

### Step 3. Check

- `wc -l web/src/views/SettingsView.vue web/src/components/MemberPreferencesForm.vue`: the view about 105 lines (under 130), the component about 190 (under about 200, VUE-1).
- `grep -n "memberPreferences" web/src/views/SettingsView.vue`: no match.
- Run the commands under Tests.

## Interfaces and data

- UI: no change. `MemberPreferencesForm` has no props and no emits; it reads `useHouseholdStore()` (`state`, `profile`, `errorStatus`, `updateProfile`, `ensureLoaded`) and `useAuthStore()` (`user.uid`).
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/views/__tests__/SettingsView.spec.js` | the preferences cases (loading, error and Retry, fill, toggle, budget and field errors, save, "Saved", save error, unsaved edits survive a language change, section order) still pass, unedited | R2 | existing |
| T2 | all other specs (`test`) | nothing else breaks | R2 | existing |

No new test: the scope excludes them, and T1 already covers every behavior of the moved code through the full tree.

Commands:

- test: `npm --prefix api test && npm --prefix web run test:unit -- --run` (all pass); `git diff --stat main -- web/src/views/__tests__` shows nothing (R2: no test edited).
- lint: `npm --prefix api run lint && npm --prefix web run lint`, no problems (R3).
- build: `npm --prefix web run build`, succeeds with no warnings beyond the current ones (R3).
- size: the `wc -l` and `grep` of Step 3 (R1).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | a move-only refactor | — |

TD-member-settings-ui-F1 is resolved by this task (task-doc-updates records it).

## Size

- Production code: about 360 changed lines in 2 files (about 180 removed from the view, about 190 added in the component); new runtime dependencies: none.
- Increment budget: over the ~300 guideline only because moved lines count twice; accepted by the user on 2026-12-18 (scope, Impact).

## Risks

- The form resets unsaved edits on a language change if the fill moves out of the `watch`: the `watch` is moved verbatim, and the spec case for it (T1) guards it.
- Scoped `.day-row` rules stop matching in the child: they move with the markup into the same SFC; the responsive layout is checked in task-testing at 360 px and 600 px+.
- A wrapper element changes the DOM or spacing: the child is multi-root and the `section` with `mb-6` stays in the view.

## Changes since the previous version

—
