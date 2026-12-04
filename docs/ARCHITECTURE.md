# Architecture

## Overview

A Vue 3 single-page app (`web/`) and an Express 5 REST API (`api/`) in one repository. The web app signs users in with Google through Firebase Authentication and sends every read and write to the API with the user's ID token; the API verifies the token, checks that the user belongs to the household, and reads and writes Cloud Firestore through the Firebase Admin SDK. The parts below are planned in `docs/ROADMAP.md`; each row names the task that adds it.

## Components

| Component | Location | Responsibility |
| --- | --- | --- |
| Web app | `web/` | Vue 3 SPA (create-vue, Vue Router, Pinia, vue-i18n): pages, forms, client-side validation, calls to the API (from `web-foundation`) |
| API | `api/` | Express 5 REST API: routes, validation, authentication and authorization, business rules such as recurrence and the daily plan (from `api-foundation`) |
| Database | Cloud Firestore | households, rooms, chores and completions, reached only through the API with the Admin SDK (from `firestore-connection`) |
| Authentication | Firebase Authentication | Google sign-in in the web app; ID tokens verified by the API (from `auth-api` and `auth-web-google`) |

### API modules

| Module | Responsibility | Task |
| --- | --- | --- |
| `api/src/app.js` | `createApp({ logRequests })` builds the Express app without listening, so tests start it on port 0 (API-7) | api-foundation |
| `api/src/server.js` | entry point: loads the configuration, listens, shuts down on SIGINT/SIGTERM (forced exit after 10 s) | api-foundation |
| `api/src/config.js` | pure `loadConfig(env)` → frozen `{ port }`; the only module that interprets configuration values (`server.js` passes it `process.env`) | api-foundation |
| `api/src/routes/` | one Express router per resource, mounted under `/api` (`health.js`) | api-foundation |
| `api/src/middleware/` | `notFound` and `errorHandler` (`errors.js`): the common error format (API-4, API-6) | api-foundation |

### Web modules

| Module | Responsibility | Task |
| --- | --- | --- |
| `web/vite.config.js` | dev server proxy from `/api` to `http://localhost:3000` (SEC-8); vue-i18n compile-time flags; `vitest.config.js` merges it | web-foundation |
| `web/src/main.js` | creates the app with Pinia, vue-i18n and the router | web-foundation |
| `web/src/App.vue` | a header with the language switcher above `<RouterView />`, on every page | web-i18n |
| `web/src/router/index.js` | routes, each page loaded lazily (VUE-4); today only `/` | web-foundation |
| `web/src/views/` | one component per page (VUE-1): `HomeView.vue` shows whether the API answers | web-foundation |
| `web/src/api/http.js` | the only module that calls the API (VUE-3): `request`, `get`, and `ApiError { status, message, fields }` for every error response or network failure (`status` 0) | web-foundation |
| `web/src/i18n/` | `createAppI18n(locale = saved choice or ro)` (Composition API mode, `ro` fallback; sets `<html lang>`); `setLocale(localeRef, locale)`, the only function that changes the language, `<html lang>` and the saved choice; messages in `locales/<feature>/{ro,en}.json` with the same keys, one top-level key per file, equal to the folder name (VUE-5) | web-foundation, web-i18n |
| `web/src/components/` | reusable components: `LanguageSwitcher.vue`, a RO/EN button group with a translated `aria-label` and `aria-pressed` | web-i18n |

## Data model

Planned; each task that adds a collection confirms or changes it. Documents follow the screens (`DATA-3`): a chore keeps a copy of its room's name, and a room keeps its appliances.

| Entity | Fields | Stored in |
| --- | --- | --- |
| User | `displayName`, `email`, `locale`, `timeBudget` (minutes per weekday), `householdIds` | `users/{uid}` |
| Household | `name`, `timezone`, `ownerId`, `members` (map: uid → name and role), `memberIds` | `households/{householdId}` |
| Room | `name`, `type`, `appliances` (type and name of each), `choreCount` | `households/{householdId}/rooms/{roomId}` |
| Chore | `title`, `action`, `room: { id, name }`, `appliance`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee`, `lastDoneAt`, `nextDueAt` | `households/{householdId}/chores/{choreId}` |
| Completion | `chore: { id, title }`, `room: { id, name }`, `by: { uid, name }`, `status`, `doneAt`, `minutes` | `households/{householdId}/completions/{completionId}` |

## Main flow

Every request passes, in this order: `helmet` (so error responses carry the security headers too), `morgan`, `express.json` with a 100 kB limit, the routers, `notFound`, `errorHandler` (api-foundation).

In the web app (web-foundation): the home page calls `get("/health")` from `api/http.js`; in development the Vite server proxies `/api` to the API; an error response or network failure arrives as `ApiError`, and the page shows a translated message, never `error.message`.

Planned: a click in the web app calls a Pinia action; the API client adds the ID token; an Express route runs `authenticate` and `requireMember`, validates the input and calls the storage functions, which read or write Firestore; the JSON response updates the store, and the page shows the change.

## Decisions

Each decision names the alternatives that were considered, as the course requires; the task's `scope.md` holds the details.

| ID | Decision | Reason | Alternatives | Task |
| --- | --- | --- | --- | --- |
| D1 | Vue 3 (create-vue, Vue Router, Pinia), Express 5 and Cloud Firestore through the Admin SDK | the stack the TIC final assignment requires | none: fixed by the course | bootstrap |
| D2 | Rebuild the pre-course starter (October 2026) task by task through the agent workflow; the starter stays on a local branch as reference code | every stage visible in the GitHub history, every change reviewed through the workflow | restructure the starter in place (four stages in one old commit, without task files); a new repository | bootstrap |
| D3 | Firebase Authentication with Google sign-in; the API verifies ID tokens with the Admin SDK | the brief asks for Google sign-in; no passwords to store; read-only real-time listeners stay possible | the starter's own JWT with e-mail and password (more security code to keep); server-side sessions | bootstrap |
| D4 | `node:test` for the API, Vitest for the web app | what the course workflow asks for; no extra test dependency in the API | Vitest in both parts, as in the starter | bootstrap |
| D5 | One repository with `api/` and `web/`, each with its own `package.json`, run with `npm --prefix` | the layout the course suggests; independent dependencies | npm workspaces; two repositories | bootstrap |
| D6 | The web app reads and writes only through the API; the Firestore rules deny all browser access | the frontend–API architecture the course requires; authorization in one place | client SDK reads and writes guarded by security rules | bootstrap |
| D7 | Request logs with morgan (`dev` format); tests turn them off with `createApp({ logRequests: false })` | used in the course's Express chapter; one small dependency; readable lines | a hand-written middleware; pino-http (starter: JSON, hard to read in a terminal) | api-foundation |
| D8 | Configuration parsed by hand in a pure `loadConfig(env)`; `npm run dev` loads `api/.env` with `node --env-file=.env` | one variable does not justify a library; tests pass plain objects | zod (starter); `--env-file-if-exists` (Node 22.9+, differs from the documents) | api-foundation |
| D9 | Invalid and oversized JSON bodies answer fixed 400 and 413 messages; every 5xx answers a plain 500 `Internal server error` | the parser's own text echoes the request body and changes between versions; no internal detail reaches the client | the error's own message, as in the API-6 snippet | api-foundation |
| D10 | `npm run dev` runs without `node --watch` | on Windows the watcher ends the process before the shutdown handler runs | `node --watch` in `dev`; a separate `dev:watch` script can come later | api-foundation |
| D11 | Prettier with its defaults (double quotes, semicolons) for `api/`, checked by `npm run lint` together with ESLint; `eslint-config-prettier` turns off the clashing rules | one formatting check in the lint command of `AGENTS.md`; `web-foundation` aligns with it | ESLint stylistic rules only; no formatter | api-foundation |
| D12 | In development the Vite server proxies `/api` to the API; the web app always calls the relative `/api` | one origin, so the API needs no CORS (SEC-8) | CORS on the API (more configuration, an open origin to secure); production hosting is decided in `deploy` | web-foundation |
| D13 | vue-i18n (Composition API mode, `ro` default and fallback) arrives with `web-foundation` instead of `web-i18n` | the standard's library (VUE-5); no temporary hard-coded text; `web-i18n` keeps the switcher and the saved choice | a hand-written translation composable (pluralization, formatting and fallback by hand) | web-foundation |
| D14 | `npm --prefix web run lint` runs oxlint, ESLint and `prettier --check` without `--fix` or `--cache`; Prettier defaults as in the API (D11) | the lint command of `AGENTS.md` only checks and changes no file; one style in both parts | create-vue's `lint` with `--fix` and `--cache` and its Prettier preset (no semicolons, single quotes) | web-foundation |
| D15 | Keep the dependency ranges create-vue 3.24.0 generated; Vitest 5 waits for its own task | a tested set; `npm install` already resolves the latest vue, vue-router, pinia and vite | raise every range to npm's latest, including the Vitest 5 major | web-foundation |
| D16 | Translation files per feature, merged per language with an eager `import.meta.glob` and a shallow merge | built into Vite, no dependency; each feature owns its texts | `@intlify/unplugin-vue-i18n` (a dev dependency and build setup for a few small files); lazy loading per language (async switch for a few kB) | web-i18n |
| D17 | The language choice is saved in `localStorage`, allow-listed on read; Romanian when nothing valid is saved, no browser-language detection | synchronous, works before sign-in; the brief is Romanian-first | the member profile (`users/{uid}.locale`, comes with `member-settings-ui`); the browser language on the first visit | web-i18n |
| D18 | The switcher is a RO/EN button group | one tap, visible state for two languages | a `<select>` (two taps; better only for many languages) | web-i18n |
