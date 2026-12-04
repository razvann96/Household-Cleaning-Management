---
task: web-foundation
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: web-foundation
roadmap_item: web-foundation
---

# Scope: Web foundation

## Goal

A developer can install, start, build, lint and test a Vue 3 app in `web/` that opens a home page showing, in Romanian, whether the API answers; the later web tasks build on it.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `web/` is created with create-vue (JavaScript, Vue Router, Pinia, Vitest, ESLint with oxlint, Prettier); its demo content is removed | Given `npm --prefix web ci`, when `npm --prefix web run build` runs, then it succeeds, and `src/` contains none of create-vue's demo files (`HelloWorld`, `TheWelcome`, `WelcomeItem`, `icons/`, `AboutView`, the `counter` store, `logo.svg`). |
| R2 | Pages live in `src/views/` (VUE-1); routes load pages lazily (VUE-4); `src/components/` and `src/stores/` appear with their first file, in later tasks | Given the router, when it is read, then `/` loads `views/HomeView.vue` with `() => import(...)`. |
| R3 | `npm --prefix web run dev` proxies `/api` to `http://localhost:3000` (SEC-8) | Manual, steps in the README (TEST-8): given both parts running, when the browser opens `http://localhost:5173/api/health`, then it receives the API's 200 JSON. |
| R4 | One HTTP client module sends and reads JSON and turns an error response or a network failure into one error type with `status`, `message` and `fields` (VUE-3, API-4; `fields` is empty unless a 400 names fields; no token yet) | Given a mocked `fetch` answering 404 `{ error }`, when the client is called, then it throws that error type with `status` 404 and the API's message. |
| R5 | The home page calls `GET /api/health` on load and shows a loading state, then "API is working" with the uptime, or "API unreachable" | Given a mocked client that fails, when the home page mounts, then it shows the unreachable message; given one that answers `ok`, it shows the working message. |
| R6 | vue-i18n (Composition API mode) with Romanian as the default and fallback locale and English; every text of R5 comes from the translation files (VUE-5) | Given the home page mounted with the locale `ro`, then it shows the Romanian texts, and with `en`, the English ones. |
| R7 | The Romanian and English translation files have the same keys | Given the two files, when the unit test compares their keys, then they match. |
| R8 | Prettier uses its defaults (double quotes, semicolons), as in the API (D11); `npm --prefix web run lint` runs ESLint, oxlint and `prettier --check` without fixing files | Given the finished code, when `npm --prefix web run lint` runs, then it reports nothing and changes no file. |
| R9 | `npm --prefix web run test:unit -- --run` runs the Vitest suite once and exits | Given a fresh checkout, when `npm --prefix web ci` and the test command run, then all tests pass. |

## Out of scope

- Language switcher, saved language choice, browser language detection, per-feature translation files (web-i18n)
- Layout shell, navigation, UI library or CSS framework, other pages (web-layout-shell)
- `web/.env.example` and the Firebase web configuration (auth-web-google); the ID token in the HTTP client (auth-web-google)
- TypeScript, end-to-end tests, PWA

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| create-vue (Vite) | the course's and the standards' tool; Router, Pinia, Vitest, ESLint and oxlint wired in | generates demo content to remove | chosen |
| `npm create vite` with the `vue` template | smaller start | Router, Pinia, Vitest and linting added by hand | rejected |
| Nuxt | routing and SSR built in | not the course's stack (D1); server rendering not needed | rejected |
| Vite dev proxy from `/api` to the API | same origin, no CORS (SEC-8); matches the README | only in development; production hosting decided in `deploy` | chosen |
| CORS on the API | works without a proxy | more configuration and an open origin to secure | rejected |
| vue-i18n, brought forward from web-i18n | the standard's library (VUE-5); no temporary hard-coded text | one task earlier than planned; uses this task's one new runtime dependency | chosen |
| Hand-written translation composable | no dependency | pluralization, formatting and fallback written by hand | rejected |

Versions checked on npm on 2026-12-04: create-vue 3.24.0, vue 3.5.47, vue-router 5.6.1, pinia 4.1.0, vue-i18n 11.4.25, vite 8.4.1, vitest 5.1.2, @vue/test-utils 2.6.0, eslint-plugin-vue 10.13.0, oxlint 1.96.0, prettier 3.10.2; local Node 24.15.0.

Sources consulted:

- npm registry (`npm view <package> version`), 2026-12-04
- `create-vue@3.24.0 --help` and a scaffold in a scratch folder (file list, scripts, Prettier preset)
- Reference code: `git show starter:ui/...` (`vite.config.js`, `package.json`)

Documentation for planning: https://github.com/vuejs/create-vue, https://vite.dev/config/server-options#server-proxy, https://vue-i18n.intlify.dev/guide/essentials/started.html, https://test-utils.vuejs.org/guide/

## Constraints and assumptions

- Node.js 22+, JavaScript with ES modules; generated with `npm create vue@latest -- --router --pinia --vitest --eslint --prettier web`, then cleaned.
- The API from api-foundation is unchanged; the proxy expects it on port 3000 (README).
- create-vue 3.24.0 (checked in a scratch folder) generates `"lint": "run-s \"lint:*\""` with `oxlint . --fix` and `eslint . --fix --cache`, and a `.prettierrc.json` with `semi: false, singleQuote: true`. Here the `--fix` flags are removed, so the lint command in `AGENTS.md` is a pure check, `prettier --check` is added, the `format` script rewrites files, and `.prettierrc.json` becomes `{}` like the API's.
- create-vue pins older ranges than npm's latest (for example `vitest ^4.1.11`, `pinia ^4.0.3`); task-planning decides whether to raise them.
- Code ported from the starter (`ui/`) follows the standards' layout (`views/`, `components/`, `stores/`), not the starter's feature folders.

## Impact

- Code areas touched: new `web/` folder: `vite.config.js` (proxy), `src/main.js`, `App.vue`, `router/index.js`, `views/HomeView.vue`, the HTTP client, the i18n setup and `ro.json`/`en.json`; lint and Prettier configuration.
- Documents (task-doc-updates): the README's `web/.env.local` row and setup line move to auth-web-google; roadmap item 2 mentions vue-i18n and item 3 (web-i18n) shrinks as in Follow-ups; the Vue i18n decision is added to `docs/ARCHITECTURE.md`.
- Blast radius: low; the web app is new and the API does not change.
- Increment budget: fits; about 150 lines of hand-written production code in about 8 files (create-vue's generated files do not count). Runtime dependencies: vue, vue-router and pinia (scaffold exception) plus vue-i18n, the one new dependency allowed.

## Split and placeholders

Not needed.

## Follow-ups

- web-i18n: shrinks to the language switcher, the saved choice and per-feature translation files (vue-i18n itself arrives here)

## Open questions

- None
