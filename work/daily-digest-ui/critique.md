---
task: daily-digest-ui
artifact: critique
round: 2
plan_version: 2
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: daily-digest-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R12 map to steps and tests T1–T13; R9, R10 manual (scope accepts it); R12 rests on `web/src/i18n/__tests__/locales.spec.js` (exists) |
| One logical increment; existing behavior keeps working | pass | the digest time leaves the preferences form (T13, TEST-7); `PATCH /api/me` accepts `{ timeBudget }` alone |
| Within the increment budget (files, lines, dependencies) | fail | files: 8 code files plus the locale pair, no dependency: fits. Lines: the plan says about 307; own estimate about 390 once formatted (see C1), above the plan's own 330 stop. The previous estimate by the same method, `member-settings-ui`, planned about 270 and landed at 444 (`work/done/member-settings-ui`) |
| Testable: essential tests mapped to requirements, commands given | pass | every test names a requirement; the spec files named in T6–T13 exist (`memberPreferences.spec.js`, `auth.spec.js`, `household.spec.js`, `SettingsView.spec.js`); build check and a repeatable manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 209 lines (about 200); snippets only for the worker, `enablePush`, `forgetThisDevice` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-3 (`del`, `get`, `post` in `http.js`), VUE-6, VUE-7, JS-8, SEC-3, SEC-9, SEC-10. The snippets break `curly: all` (JS-10) in four places; lint catches it, but it adds lines (C1) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D140, D157, D163 as in round 1 |
| No over-engineering | pass | T6 dropped; no layer beyond the requirements |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass, with gaps | same-origin check kept (SEC-9); `forgetThisDevice` never rejects and is bounded. Gaps: C2 and Suggestions |
| Risks identified | partly | the uncontrolled-window case is called rare but happens every time (C2) |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Size | Round 1's C1 is not resolved. The per-file figures are below what the listed contents give once Prettier and `curly: all` (JS-10) format them: `push-sw.js` about 40 (plan 30; the one-line `try`/`catch`, three brace-less `if`s and long calls expand), `push.js` about 80 (plan 60; six exports plus `keyBytes`, and the snippets alone are about 40 formatted), `memberPreferences.js` about 65 (plan 45; four new functions plus removals), `DigestSettings.vue` about 180 (plan 150; `save()` alone is 27 lines in `SettingsView.vue:51`, plus `onMounted`, `toggle`, about ten refs, a switch, hint, two alerts, three time fields and a button), rest about 25. Total about 390, over the budget of about 300 (`AGENTS.md`) and over the plan's own 330 stop, so development would stop midway. A third trimmed estimate would not be credible. | Choose one, as round 1 offered: (a) take the split the scope offered: digest time and quiet hours to a follow-up task, the digest time stays in the preferences form, the follow-up recorded as a placeholder and TD; or (b) ask the user for an explicit waiver of the line budget and record it, with the user's reason and date, in the plan (as `member-settings-ui` did on 2026-12-08). Do not decide the waiver on the user's behalf. |
| C2 | Step 1, Risks | With `includeUncontrolled: true`, the first window is often uncontrolled; `WindowClient.navigate()` rejects with a `TypeError` for a client this worker does not control (Service Worker spec), so the `catch` runs `openWindow` and a second window opens every time for that case, not "rarely". | Either focus an uncontrolled window and skip `navigate` (for example, only call `navigate` on a window whose URL is not already the target, and accept staying on the current page), or keep the code and state the behavior accurately in Risks and as a known limitation for `dev-log.md`. |

## Suggestions

- `push-sw.js`: `new URL(undefined, origin)` does not throw; it gives `/undefined` (checked with Node). Use `event.notification.data?.url ?? "/today"` so the fallback promised in Step 1 holds when `url` is missing.
- Write the snippets with braces (`curly: all`, JS-10) so they can be copied as written.
- `forgetThisDevice`: clear the 3 s timer once the race settles, so no timer stays pending in tests.

## Decision

Changes requested: run task-planning again (C1, C2). For C1, task-planning asks the user to choose the split or a waiver.
