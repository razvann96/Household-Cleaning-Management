---
task: member-settings-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: member-settings-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | fail | R1–R7, R9–R11 covered; R8 misses a sign-in in the same tab by the same uid (C1) |
| One logical increment; existing behavior keeps working | pass | existing PATCH tests keep `fields.body`; `put("/me")` test updated (T14); App switch test mocks `patch` (T15) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~260–280 lines (SettingsView nearer 110 than 95); 9 code files + 2 translation files, user kept the task whole on 2026-12-07; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T15 map every requirement; manual check 2 is the case C1 breaks |
| Concise: under about 200 lines, snippets only for critical parts | pass | 234 lines, slightly over; snippets limited to validation, store save, R8 watch |
| Follows `docs/standards/` (rule IDs) | pass | SEC-2, SEC-9, API-5, API-9, DATA-6, JS-8, VUE-6, VUE-7, TEST-8 exist and fit |
| Consistent with `docs/ARCHITECTURE.md` | pass | D17 replacement and D43 extension recorded for task-doc-updates; D84 gate respected |
| No over-engineering | pass | pure helper mirrors `choreForm.js`; no new layer or option |
| Placeholders recorded, with what removes them | pass | none; `digestTime` unread until `daily-digest`; closes TD-web-layout-shell-2 |
| Snippets correct and secure | pass | checked: `checkLocale(null)` errors, `collect` drops `{}` and `undefined`, so `{}` and unknown-only bodies give `fields.body`; `parsePutMeBody` never 400s; `http.js` exports `patch` (Step 5 must import it) |
| Risks identified | pass | out-of-order switcher PATCHes, D84, `<html lang>` writers, `step` on `type="time"` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 7 (R8), T12 | The profile language is applied only when `household.state` turns `loaded`. Stores outlive sign-out (KI-auth-web-google-3) and `ensureLoaded` returns at once for the same uid (`household.js:32`), so signing out and back in as the same user in the same tab never changes `state` and never applies the profile language. The plan's own manual check 2 (EN, sign out, RO on the sign-in page, sign in) would stay Romanian, against R8's acceptance criterion. | Apply the profile language at every sign-in, not only at a load: e.g. also trigger on `auth.user?.uid` changing to a value while the profile is loaded, or force a reload after `signIn`. Keep the "never after a PATCH" property (R9). Add a test for the same-uid re-sign-in case (to T12 or a new one). |

## Suggestions

- Step 5: set `profile` before `state = "loaded"` in `load`, so the R8 watch never reads a stale profile; say so in the plan.
- Step 6: the `household.profile` watch also fires after the switcher's successful `locale` PATCH and resets unsaved budget edits on Settings. Consider resetting the form only after Settings' own save and on load, or accept it and note it in `dev-log.md`.
- Steps 4 and 10: weekday names could come from `Intl.DateTimeFormat(locale, { weekday: "long" })` instead of 14 translation keys; optional.

## Decision

changes-requested: run task-planning again for C1.
