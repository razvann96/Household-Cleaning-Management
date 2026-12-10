---
task: daily-digest-ui
artifact: critique
round: 3
plan_version: 3
verdict: approved   # approved | changes-requested
---

# Plan critique: daily-digest-ui, round 3

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R6, R11 by T1–T8; R9, R10 manual (scope accepts it); R12 by `web/src/i18n/__tests__/locales.spec.js`. R7, R8 split out by the user's choice (2026-12-10), recorded as TD-daily-digest-ui-1 with the follow-up `digest-quiet-hours-ui` |
| One logical increment; existing behavior keeps working | pass | the preferences form is untouched; `SettingsView.spec.js` passes unchanged (jsdom has no `serviceWorker`, so the section shows the hint); `signOut` still always reaches `firebaseSignOut` |
| Within the increment budget (files, lines, dependencies) | pass | 6 code files plus the locale pair; own estimate about 240–260 formatted lines (`push.js` ~90 with `pushRegistration`, `disablePush`, `keyBytes`; `DigestSettings.vue` ~95; `push-sw.js` ~40, as written in the snippet); no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | every test names a requirement; `auth.spec.js` exists and already mocks `@/api/http.js`; `web/src/components/__tests__/` exists; build output check and a repeatable manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 215 lines (about 200); snippets only for the worker, `enablePush`, `forgetThisDevice` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-3 (`get`, `post`, `del` exist in `http.js`), VUE-6, JS-10 (snippets now braced), SEC-3, SEC-9, SEC-10 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D140 (`generateSW`, no `devOptions`, checked in `vite.config.js`), D157, D163; no import cycle: `http.js` never imports a store |
| No over-engineering | pass | no layer or option beyond the requirements; 8 tests for 7 automated requirements |
| Placeholders recorded, with what removes them | pass | TD-daily-digest-ui-1, `TODO` in `DigestSettings.vue`, removed by `digest-quiet-hours-ui` |
| Snippets correct and secure | pass | same-origin allow-list on the tap URL (SEC-9), `?? "/today"` fallback (round 2 suggestion); `navigate` only when the URL differs, its rejection caught (C2); `forgetThisDevice` never rejects, timer cleared; a failed save unsubscribes (R4); `public/push-sw.js` is linted with browser globals and reaches worker globals through `self` |
| Risks identified | pass | uncontrolled window, first visit to Settings before registration, `DELETE` then failed `unsubscribe`, slow `DELETE` on sign-out |

## Previous required changes

| ID | Status |
| --- | --- |
| C1 | resolved: the user chose the split (a); R7, R8 recorded as TD-daily-digest-ui-1; about 225 lines in 6 code files |
| C2 | resolved: no second window; the uncontrolled-window behavior is stated in Risks for `dev-log.md` |

## Required changes

None.

## Suggestions

- task-doc-updates: add `digest-quiet-hours-ui` to `docs/ROADMAP.md` (row 47 still lists the quiet-hours fields under `daily-digest-ui`).
- `signIn`'s failure path now also unsubscribes the browser; harmless, but say so in the comment next to the call so a reader does not take it for a bug.
- `openTarget`: `open.focus()` can reject in rare browser states; a `.catch(() => {})` keeps `navigate` running.

## Decision

Approved: development can start.
