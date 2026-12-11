---
task: digest-quiet-hours-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: digest-quiet-hours-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 3/T10; R2–R3 T1, T5; R4 T3, T6; R5 T2, T7; R6 T3, T8; R7 T4, T9; R8 Step 4/T12–T13; R9 Step 6/T14; R10 Step 2 (no watch)/T11 |
| One logical increment; existing behavior keeps working | pass | API unchanged; `DigestSettings.spec.js` keeps `idle` state, so the form is not mounted there |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~70 + ~120 + ~6 + ~25 + ~12 + ~3 ≈ 235 lines, 6 code files + 2 locale files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T14 map to R1–R10; commands from `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; one snippet (`digestHint`) |
| Follows `docs/standards/` (rule IDs) | pass | JS-8 pure module, VUE-1 split, VUE-5 keys in both locales, VUE-6 `min-height="44"`/`flex-wrap`, VUE-7 client checks + API field errors, TEST-7 changed tests justified by R8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | `updateProfile` via the store (VUE-2/VUE-3); shape matches `checkQuietHours` (`api/src/validation/users.js:68`) and `pickQuietHours` (`api/src/db/users.js`) |
| No over-engineering | pass | one helper module, one component; no options beyond scope |
| Placeholders recorded, with what removes them | pass | none new; `TODO(TD-daily-digest-ui-1)` at `DigestSettings.vue` end removed |
| Snippets correct and secure | pass | `digestHint` matches `inQuietHours` + `isDigestDue` (`api/src/digest/digest.js:33-52`): from inclusive, to exclusive; "never" exactly when `from > to && digestTime >= from` |
| Risks identified | pass | drift from the API rule, `""` from incomplete time inputs, Pinia in `DigestSettings.spec.js` |

Verified in code: `pickPreferences` (`web/src/stores/household.js:6`) drops `quietHours`; `updateProfile` replaces `profile` only; `SettingsView.vue:39` refills the preferences form on `state === "loaded"` only; `reasonOf` in `web/src/apiErrors.js:19`; the digest-time field at `SettingsView.vue:186`; `memberPreferences.js` holds `DEFAULT_DIGEST_TIME`, `DIGEST_TIME` and the digest parts named in Step 4.

## Required changes

None.

## Suggestions

- T12: the new form reuses `data-testid="digest-time"`, and `SettingsView` mounts it (state `loaded`), so the existing `wrapper.get('[data-testid="digest-time"]')` calls (`SettingsView.spec.js:173`, `:214`) would silently hit the new field. Scope the "no digest-time" assertion to the preferences form (for example `wrapper.get('[data-testid="preferences"]')` or the form element), and remove the old `setValue` calls rather than leaving them to pass on the wrong field.
- T11 runs both forms in `SettingsView`, so `DigestSettings` calls the real `pushRegistration` in jsdom (as it does today); if that is slow or noisy, mock `@/push.js` in that spec.
- `toScheduleForm` with a saved `quietHours` keeps its `from`/`to` when the switch is turned off and on again (R3 "or the saved values"); T5 can assert that directly.

## Decision

approved: development can start.
