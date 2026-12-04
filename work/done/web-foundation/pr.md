---
task: web-foundation
artifact: pr
branch: web-foundation
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/2
---

# feat(web-foundation): add the vue web app with the api status page

## Summary

Adds the Vue 3 single-page app in `web/` (create-vue 3.24.0: Vue Router, Pinia, Vitest, ESLint with oxlint, Prettier). The home page shows, in Romanian by default or in English, whether the API answers. The later web tasks build on this foundation: a dev proxy from `/api`, one HTTP client with one error type, and vue-i18n.

## Changes

- `web/**`: create-vue scaffold, committed unchanged first so generated code can be told apart from written code; then the demo content (`HelloWorld`, `TheWelcome`, `WelcomeItem`, `icons/`, `AboutView`, the `counter` store, `assets/`, `web/README.md`) removed
- `web/package.json`, `.prettierrc.json`, `.editorconfig`, `.prettierignore`, `eslint.config.js`: Prettier defaults as in the API (double quotes, semicolons); `lint` runs oxlint, ESLint and `prettier --check` without fixing files; project ESLint rules (`eqeqeq`, `prefer-const`, `no-var`, `curly`)
- `web/vite.config.js`: dev proxy `/api` → `http://localhost:3000` (same origin, no CORS); vue-i18n compile-time flags
- `web/src/api/http.js`: HTTP client (`request`, `get`) that sends and reads JSON and turns every error response or network failure into `ApiError { status, message, fields }` (`status` 0 when there is no response; `fields` only on a 400)
- `web/src/i18n/`: `createAppI18n(locale)` with vue-i18n in Composition API mode, Romanian as the default and fallback locale, `ro.json` and `en.json` with the same keys
- `web/index.html`, `src/main.js`, `src/App.vue`, `src/router/index.js`, `src/views/HomeView.vue`: `lang="ro"`, one lazily loaded route `/`, and a home page that calls `GET /api/health` and shows checking, working with the uptime, or unreachable
- New runtime dependency: `vue-i18n` (plus `vue`, `vue-router` and `pinia` under the scaffold exception); Prettier raised to `^3.10.2`
- Tests: `http.spec.js` (3), `HomeView.spec.js` (2), `locales.spec.js` (1)

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
npm --prefix web run build
```

Manual checks (with `npm --prefix api run dev`, using an `api/.env` from `api/.env.example`, and `npm --prefix web run dev` running):

1. Open `http://localhost:5173/api/health`: the API's 200 JSON `{"status":"ok","uptimeSeconds":…}` comes through the proxy.
2. Open `http://localhost:5173/`: "Household Cleaning" and "API-ul funcționează" with "Pornit de … s"; no horizontal scroll at 360 px.
3. Stop the API and reload: "API-ul nu răspunde". Start it again and reload: the page recovers.

Results: API 7 and web 6 tests pass; lint reports nothing and changes no file; the build puts `HomeView` in its own chunk. All exploratory checks passed except the graceful shutdown with Ctrl+C, which needs an interactive SIGINT and was not run (the API is unchanged since api-foundation).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None. Review nit F1, accepted: the comment in `web/src/api/http.js` says the dev proxy answers a stopped API with a 500; it answers 502 `text/plain`. The behaviour is correct; the comment is fixed by the next task that touches `http.js`.

## Follow-ups

- web-i18n: shrinks to the language switcher, the saved language choice and per-feature translation files (vue-i18n itself arrives here)
- web-layout-shell: a catch-all (not-found) route; an unknown path such as `/nope` shows an empty page for now
- auth-web-google: `web/.env.example`, the Firebase web configuration and the ID token in the HTTP client
- Known issue: `npm audit` in `web/` reports 5 moderate advisories in dev dependencies only (`@vue/test-utils` → `js-beautify` → `editorconfig`/`glob`); runtime dependencies have none
