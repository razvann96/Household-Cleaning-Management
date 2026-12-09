---
task: pwa-install
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: pwa-install, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 config + post-build commands (R3 network check in task-testing); R4 T5; R5 T1, T4; R6 T2; R7 T3 (card) and T6 (Settings section absent); R8 T6, T7; R9 T1, T2, T5, T8 |
| One logical increment; existing behavior keeps working | pass | `visible` is false in jsdom (not iOS, not standalone, no event), so the existing Settings and Onboarding queries do not change; the global `useRegisterSW` mock keeps `App.spec.js` worker-free; `mountWithLocale` returning `pinia` is additive (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate unchanged from round 1: about 200 lines in 9–10 code files; the `v-if` and `cardTitle` add a few lines. One runtime dependency, `workbox-window` |
| Testable: essential tests mapped to requirements, commands given | pass | 5 new + 2 added + 1 existing; build checks as commands |
| Concise: under about 200 lines, snippets only for critical parts | pass | 196 lines; snippets for config and store only |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2, JS-8, JS-9, VUE-5, SEC-8, TEST-4 as in round 1; `SettingsView.vue` over VUE-1 stays tracked by TD-member-settings-ui-F1 |
| Consistent with `docs/ARCHITECTURE.md` | pass | update snackbar at top, clear of Today's Undo snackbar (D101) |
| No over-engineering | pass | `mode`/`visible` moved to the store only because two consumers need them; no `devOptions`, no `runtimeCaching` |
| Placeholders recorded, with what removes them | pass | none; iOS standalone sign-in is a known issue with follow-up `pwa-standalone-sign-in` |
| Snippets correct and secure | pass | `visible` derived from `mode`, so card and section agree; `window.matchMedia` is not stubbed in `vitest.setup.js`, so T3 assigning and deleting it is safe; prompt event cleared before `prompt()` |
| Risks identified | pass | as in round 1 |

## Required changes

None. C1 (round 1) is resolved: Step 6 gates the Settings section on `install.visible`, Step 3 moves `mode`/`visible` into the store, T6 checks the section is absent without an install path, and the card title uses `install.cardTitle`.

## Suggestions

- T6, T7: the event is set after mount; await `nextTick()` (or `flushPromises()`) before querying `install-card`.
- Store: the environment is read once per store; a test that changes the user agent or `matchMedia` must do it before the first `useInstallStore(pinia)` call (the plan says so; keep it in the spec as a comment).

## Decision

approved: development can start.
