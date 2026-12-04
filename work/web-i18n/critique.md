---
task: web-i18n
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: web-i18n, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 T1; R2 T2; R3 T3 (both cases); R4 T4; R5 T1, T2 and the factory; R6 Step 1, T5; R7 Steps 3–4, T1 (label), manual check. R5's "click on RO" case is not asserted (S2) |
| One logical increment; existing behavior keeps working | pass | `main.js` unchanged (default argument reads the saved choice); `HomeView` and its spec change only the key and import paths; `http.spec.js` untouched |
| Within the increment budget (files, lines, dependencies) | pass | Own count: 8 production files (`index.js`, 4 JSON, `LanguageSwitcher.vue`, `App.vue`, `HomeView.vue`), about 110 lines, no new dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 5 tests, one per requirement group; T4 protects R4; test, lint, build and manual R7 commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 163 lines; snippets only for `index.js` and the header |
| Follows `docs/standards/` (rule IDs) | pass, with a note | VUE-1, VUE-5, VUE-6, JS-8, TEST-4, TEST-7 respected. The `buildMessages` snippet has `if (…) Object.assign(…)` without braces, which fails `curly: ["error", "all"]` (JS-10, checked with `npx eslint --stdin`); see S1 |
| Consistent with `docs/ARCHITECTURE.md` | pass | factory and `ro` default/fallback kept (D13); `App.vue` "holds only `<RouterView />`" and the `i18n/` row change, for task-doc-updates |
| No over-engineering | pass | shallow merge instead of the starter's `deepMerge`, no singleton, no store for one ref, no lazy loading |
| Placeholders recorded, with what removes them | pass | none needed; profile sync is already `member-settings-ui` |
| Snippets correct and secure | pass, with a note | glob, regex and guarded storage are correct; `localStorage` access sits inside `try`, so a throwing property getter is also caught; `aria-pressed` `false` renders `"false"` (checked in `runtime-dom` `patchAttr`); `useI18n()` without options returns the global composer, as `HomeView` already relies on. Lint issue: S1 |
| Risks identified | pass | `aria-pressed` rendering, key collisions in the shallow merge (guarded by T5), `document` in the factory |

## Required changes

None.

## Suggestions

- S1 (JS-10): write the guard in `buildMessages` with braces, `if (messages[locale]) { Object.assign(messages[locale], content); }`; the snippet as written fails lint (`curly`).
- S2 (R5): in T1, click RO after EN and assert `document.documentElement.lang === "ro"` and RO `aria-pressed="true"`; R5's criterion names that case and no test covers it.
- S3 (T1): `common.appName` is "Household Cleaning" in both languages, so the `<h1>` proves nothing about the switch; rely on the status text and the group's `aria-label`.
- S4 (JS-6): Step 2 says only `SUPPORTED_LOCALES` and `setLocale` are exported, while "Interfaces and data" also lists `DEFAULT_LOCALE`, which no other file imports. Keep it private, or use it in a test, and record the choice in `dev-log.md`.

## Decision

Approved: development can start.
