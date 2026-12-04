---
task: web-foundation
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: web-foundation, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Steps 2 and 9 (`git ls-files`); R2 Step 8; R3 Step 5 and manual step 1; R4 Step 6, T1–T3; R5 Step 8, T4–T5; R6 Step 7, T4–T5; R7 T6; R8 Steps 3–4 and `git status --porcelain`; R9 Tests. |
| One logical increment; existing behavior keeps working | pass | New `web/` only; the API and its tests do not change. |
| Within the increment budget (files, lines, dependencies) | pass | Count: written or rewritten source is about 8 files (`http.js`, `i18n/index.js`, `ro.json`, `en.json`, `HomeView.vue`, `main.js`, `App.vue`, `router/index.js`), about 170 lines. Small edits to create-vue's config files (`package.json`, `.prettierrc.json`, `.editorconfig`, `eslint.config.js`, `vite.config.js`, `index.html`) and the new `.prettierignore` are counted as generated or configuration, as in the confirmed scope ("about 8 files"). Code review should count the same way. One new runtime dependency: vue-i18n. |
| Testable: essential tests mapped to requirements, commands given | pass | Six tests, each mapped to a requirement; commands and manual steps are given. |
| Concise: under about 200 lines, snippets only for critical parts | pass | 219 lines, slightly over. The `http.js` snippet is almost the whole module; trim it first if the plan is revised. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1/3/4/5/6, SEC-8, API-4, JS-10, TEST-1/4, D11 cited and applied. `ApiError` and `request` exported for `get` and the tests (JS-6). |
| Consistent with `docs/ARCHITECTURE.md` | pass | The web app row already names vue-i18n; Prettier aligns with D11. |
| No over-engineering | pass | No store, no token, no environment base URL; the i18n factory is justified by TEST-4. |
| Placeholders recorded, with what removes them | pass | None needed; follow-ups are in the scope. |
| Snippets correct and secure | pass | Checked against a create-vue 3.24.0 scaffold in a scratch folder: scripts, `.prettierrc.json`, `.editorconfig` `max_line_length = 100`, the `eslint.config.js` order (`buildFromOxlintConfigFile`, then `skipFormatting`), `vitest.config.js` merging `vite.config.js`, the demo file list and `web/.gitignore` (`.vscode/*`, `coverage`, `.eslintcache`) match the plan. Fixed `/api` base, no token, error messages not rendered. |
| Risks identified | pass | Node `engines`, Prettier style of generated files, proxy behaviour with the API stopped. |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| – | – | None | – |

## Suggestions

- T1–T3: `new Response(JSON.stringify(body))` has the content type `text/plain;charset=UTF-8` (checked with Node 24), so with the `readJson` content-type check T1 would return `null` and T2 would get the fallback message. Build the stubs with `Response.json(body, { status })`, which sets `application/json`. Do not loosen `readJson` to make the tests pass.
- GIT-3: after Step 2 alone, `main.js` and `App.vue` still import deleted files and Vitest finds no test file (exit code 1). Commit the deletions together with the rewrites and the first tests, so the tests pass after every commit.

## Decision

Approved: development can start.
