---
task: digest-quiet-hours-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: 428e685    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: digest-quiet-hours-ui, round 1

## Reviewed

- `git diff main...428e685`: 18 files, +1008 / -65 lines (13 in `web/src`: production about 287 changed lines in 6 code files plus 2 locale files; no new dependency)
- build: built (only the existing chunk-size warning); test: API 251 passed, 0 failed; web 409 passed (55 files), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `e23eb04` | 1. `digestSchedule.js` | conforms; `digestHint` matches `inQuietHours` / `isDigestDue` (`api/src/digest/digest.js:28-52`): From inclusive, To exclusive, "never" exactly when `from > to && digestTime >= from`; `TIME` equals the API's regex; pure (JS-8) |
| 2 | `a9e603f` | 2. `DigestScheduleForm.vue`, 5. Store, 6. new keys | conforms; form filled once with no watch (R10); save mirrors `SettingsView.save` (pending guard, values kept on failure); 142 lines (VUE-1); `min-height="44"`, `flex-wrap` (VUE-6); order deviation justified (T6 needs the store, tests need the text) |
| 3 | `a84c548` | 3. `DigestSettings.vue` | conforms; form outside `<template v-if="checked">`, gated on `state === 'loaded'` (R1); `TODO(TD-daily-digest-ui-1)` removed |
| 4 | `64c9ac3` | 4. Preferences form, 6. removed keys | conforms; no digest leftovers in `memberPreferences.js` or `SettingsView.vue`; changed tests T12/T13 follow R8 (TEST-7); critique suggestion on T12 applied (assertion scoped to `preferences`) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/views/__tests__/SettingsView.spec.js:254`, `:278` | `wrapper.get(...).exists()` is always true: `get` already throws when the element is missing | TEST-3 | optional: use `find(...).exists()` or drop `.exists()` |
| F2 | nit | `web/src/views/__tests__/SettingsView.spec.js:176`, `:203`, `:215` | `wrapper.get("form")` now picks the first of two forms on the page; correct only because the preferences form comes first | TEST-4 | optional: scope to `[data-testid="preferences"] form`, as the new T11 does |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none added; TD-daily-digest-ui-1 resolved, its `TODO` removed)
- Accepted as debt in this review: none (F1, F2 are optional nits)

## Decision

approved: continue with task-testing.
