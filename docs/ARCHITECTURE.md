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
| `api/src/app.js` | `createApp({ logRequests, firebaseProjectId, checkDatabase, readyTimeoutMs })` builds the Express app without listening, so tests start it on port 0 (API-7); the project ID reaches the modules that need the database through it (`checkDatabase` and `readyTimeoutMs` are test seams) | api-foundation, firestore-connection |
| `api/src/server.js` | entry point: loads the configuration, passes `firebaseProjectId` to `createApp`, listens, shuts down on SIGINT/SIGTERM (forced exit after 10 s) | api-foundation, firestore-connection |
| `api/src/config.js` | pure `loadConfig(env)` → frozen `{ port, firebaseProjectId }` (`null` when unset or blank); the only module that interprets configuration values (`server.js` passes it `process.env`) | api-foundation, firestore-connection |
| `api/src/db/firestore.js` | the only module that starts the Admin SDK (DATA-4): `getDb(projectId)` initializes it once, on first use, and throws without a project ID; `pingDatabase` lists the root collections; `closeDb` releases the client (tests). The SDK picks the emulator (`FIRESTORE_EMULATOR_HOST`) or the key (`GOOGLE_APPLICATION_CREDENTIALS`) by itself | firestore-connection |
| `api/src/routes/` | one Express router per resource, mounted under `/api`: `health.js` (`createHealthRouter`: liveness `GET /`, readiness `GET /ready`), `catalog.js` (`createCatalogRouter`: public read-only `/catalog/...`), `households.js` (`createHouseholdsRouter`: read routes for a household, its rooms and chores) | api-foundation, firestore-connection |
| `api/src/middleware/` | `notFound` and `errorHandler` (`errors.js`): the common error format (API-4, API-6) | api-foundation |
| `api/src/catalog/` | `catalog.json`: the default library (data, keys are the document IDs); `templates.js`: builds one denormalized template document (rooms → appliances → chores); `seed.js`: the `seed:catalog` command | chore-catalog-api |
| `api/src/db/catalog.js` | the storage module for the catalog (DATA-1): `write` (full `set`, one batch, idempotent), `listItems(kind)`, `listTemplateSummaries`, `getTemplate`; calls `getDb` only inside its methods | chore-catalog-api |
| `api/src/dates.js` | `dayKey(date, timeZone)` and `dueState(nextDueAt, now, timeZone)`: calendar-day boundaries with the built-in `Intl.DateTimeFormat` (DATA-9); `addDays(day, n)` on day keys and `startOfDay(day, timeZone)`, the instant of local midnight (offset read twice, so correct on a summer-time change day) | read-api, seed-data |
| `api/src/recurrence.js` | `nextDueAt(recurrence, after, timeZone)` → local midnight of the next due day, or `null`: elastic = the day of `after` + `everyDays`; fixed = the next RRULE occurrence strictly after that day; an unknown type throws. Reused by `chores-write-api` and `daily-plan-api` | seed-data |
| `api/src/seed/` | the demo data: `households.js` (`generateDemoHouseholds({ catalog, names, now })`, deterministic: fixed Faker seed, every date from `now`; members, rooms, chores, fixed rules), `history.js` (`buildHistory`: completions of the last 60 days, `lastDoneAt`, `nextDueAt`), `demo.js` (`seedDemo({ env, now, log })` → exit code: guards, generate, write, count lines), `cli.js` (the `seed` command) | seed-data |
| `api/src/db/households.js` | the storage module for households (DATA-1): `getHousehold` (explicit pick, no `memberIds`), `listRooms`, `getRoom`, `listChores` (ISO dates, sorted in memory, never-due last); `replaceHousehold(demo)` (recursive delete of the household, then writes in batches of `MAX_BATCH` = 500; returns the counts); calls `getDb` only inside its methods | read-api, seed-data |
| `api/src/routes/households.js` | `createHouseholdsRouter`: five `GET` routes under `/households/:householdId`; `router.param` allow-lists the ID segments with the exported `ID_PATTERN` before any read (SEC-9); the chores list adds `due` to every chore, then applies the `roomId` and `due` filters; open until `auth-api` (`TODO(TD-read-api-1)`) | read-api, rooms-chores-views |

### Firebase configuration

| File | Responsibility | Task |
| --- | --- | --- |
| `firebase.json` | rules file; Auth emulator 127.0.0.1:9099, Firestore 127.0.0.1:8080, Emulator UI 127.0.0.1:4000, single-project mode | firestore-connection |
| `.firebaserc` | default project `demo-household-cleaning` (the `demo-` prefix keeps the emulators from real resources, DATA-7) | firestore-connection |
| `firestore.rules` | deny every read and write from browsers (D6, SEC-11); the Admin SDK bypasses them | firestore-connection |
| `emulator-data/` | git-ignored export of the development emulators, written on Ctrl+C and imported at start by `npm --prefix api run emulators` (D41); the test emulators never use it | seed-data |

### Web modules

| Module | Responsibility | Task |
| --- | --- | --- |
| `web/vite.config.js` | dev server proxy from `/api` to `http://localhost:3000` (SEC-8); vue-i18n compile-time flags and `vite-plugin-vuetify` (development tool); `vitest.config.js` merges it, inlines `vuetify` under `test.server.deps`, and loads `vitest.setup.js` (a `ResizeObserver` stub for jsdom) | web-foundation, web-layout-shell |
| `web/src/main.js` | creates the app with Pinia, vue-i18n, the router and Vuetify | web-foundation, web-layout-shell |
| `web/src/plugins/vuetify.js` | `createAppVuetify()`, a factory (a singleton would leak between tests, TEST-4): 960 px `mobileBreakpoint` and a calm light theme (primary `#2F6F6A`, AA contrast checked) | web-layout-shell |
| `web/src/App.vue` | the `v-app` shell: `AppNavigation` (sidebar, or top bar plus bottom navigation) around a `<main>` with `<RouterView />`, on every page | web-i18n, web-layout-shell |
| `web/src/router/index.js` | routes, each page loaded lazily (VUE-4): `/` (Today), `/rooms`, `/rooms/:roomId` (`room`), `/history`, `/settings` and a catch-all not-found route | web-foundation, web-layout-shell, rooms-chores-views |
| `web/src/views/` | one component per page (VUE-1): `PlaceholderView.vue` (Today, History; `TD-web-layout-shell-1`), `RoomsView.vue` (room cards), `RoomView.vue` (one room's appliances and chores; the room comes from the rooms list, so an unknown room is one missing from it), `SettingsView.vue` (the system status, `TD-web-layout-shell-2`), `NotFoundView.vue`. Both room views count `idle` as loading and render content only when the stores they read are `loaded` | web-foundation, web-layout-shell, rooms-chores-views |
| `web/src/config.js` | `getHouseholdId(env)`: the trimmed `VITE_DEMO_HOUSEHOLD_ID`, or `null` (`TODO(TD-rooms-chores-views-1)`); tests mock it, so none depends on `web/.env.local` | rooms-chores-views |
| `web/src/stores/` | Pinia setup stores (VUE-2), calling the API only through `api/http.js`: `rooms.js` (`rooms`, `state` `idle`/`loading`/`loaded`/`error`, `errorStatus`, `load`, `roomById`); `chores.js` (all chores of the household plus its `timezone`, loaded together with `Promise.all`; `byRoom(id)` keeps the API's due order) | rooms-chores-views |
| `web/src/api/http.js` | the only module that calls the API (VUE-3): `request`, `get`, and `ApiError { status, message, fields }` for every error response or network failure (`status` 0) | web-foundation |
| `web/src/i18n/` | `createAppI18n(locale = saved choice or ro)` (Composition API mode, `ro` fallback; sets `<html lang>`); `setLocale(localeRef, locale)`, the only function that changes the language, `<html lang>` and the saved choice; messages in `locales/<feature>/{ro,en}.json` with the same keys, one top-level key per file, equal to the folder name (VUE-5) | web-foundation, web-i18n |
| `web/src/components/` | reusable components: `LanguageSwitcher.vue`, a RO/EN button group with a translated `aria-label` and `aria-pressed` (web-i18n); `AppNavigation.vue`, one items array rendered as a `v-navigation-drawer` or a `v-bottom-navigation` by `useDisplay().mobile`, with four inline-SVG icon components; `BasePage.vue` (title and content); `BaseState.vue` (loading, empty or error text, `role="alert"` only for errors); `ChoreRow.vue`, one chore with its due badge (the text, not the colour, carries the meaning), details and last-done date formatted in the household's time zone (rooms-chores-views) | web-i18n, web-layout-shell, rooms-chores-views |

## Data model

The catalog collections exist (`chore-catalog-api`); households with their rooms, chores and completions are written so far only by the demo seed (`seed-data`); users are planned. Each task that adds a collection confirms or changes it. Documents follow the screens (`DATA-3`): a chore keeps a copy of its room's name, and a room keeps its appliances.

| Entity | Fields | Stored in |
| --- | --- | --- |
| User | `displayName`, `email`, `locale`, `timeBudget` (minutes per weekday), `householdIds` | `users/{uid}` |
| Household | `name`, `timezone`, `ownerId`, `members` (map: uid → name and role), `memberIds` | `households/{householdId}` |
| Room | `name`, `type`, `appliances` (`[{ type, name }]`), `choreCount` | `households/{householdId}/rooms/{roomId}` |
| Chore | `title`, `action`, `room: { id, name }`, `appliance` (`{ type, name }` or `null`), `recurrence` (`{ type: "elastic", everyDays }` or `{ type: "fixed", rule: "<RRULE without DTSTART>" }`), `minutes`, `effort`, `importance`, `notify`, `assignee` (a member uid, or `null` for the shared pool), `lastDoneAt`, `nextDueAt` (Timestamps, local midnight in the household's time zone) | `households/{householdId}/chores/{choreId}` |
| Completion | `chore: { id, title }`, `room: { id, name }`, `by: { uid, name }`, `status`, `doneAt`, `minutes` | `households/{householdId}/completions/{completionId}` |
| Catalog item | room types, appliances, actions: `key` (= document ID) and kind-specific fields; chores: `key`, room type or appliance, `action`, `recurrence: { type: "elastic", everyDays }`, `minutes`, `effort`, `importance`, `notify`; names only in the web locale files | `catalogRoomTypes`, `catalogAppliances`, `catalogActions`, `catalogChores` (document ID = key) |
| Catalog template | `key`, `roomTypes`, the whole tree (rooms → appliances → default chores) in one document | `catalogTemplates/{key}` |

## Main flow

Every request passes, in this order: `helmet` (so error responses carry the security headers too), `morgan`, `express.json` with a 100 kB limit, the routers, `notFound`, `errorHandler` (api-foundation).

In the web app (web-foundation, web-layout-shell): the Settings page calls `get("/health")` from `api/http.js`; in development the Vite server proxies `/api` to the API; an error response or network failure arrives as `ApiError`, and the page shows a translated message, never `error.message`.

The Rooms pages (rooms-chores-views): on mount the view calls `load()` on the rooms and chores stores; each store reads the household ID from `config.js` (an error state without a request when it is missing), calls `get` and sets its `state`; the view renders loading, error, not-found or content from those states.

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
| D19 | `firebase-admin` is the Firestore client of the API | the course stack (D1); Firestore and, later, ID-token checks in one package | `@google-cloud/firestore` (a second package for Auth later) | firestore-connection |
| D20 | The Admin SDK starts lazily; without a project ID the API still starts and only `/api/health/ready` answers 503 | liveness and the existing tests need no Firebase configuration | fail fast at startup (every run, tests included, would need Firebase configuration) | firestore-connection |
| D21 | The readiness route sends its fixed 503 `Database unavailable` itself, outside the error handler | D9 stays true for unexpected errors (every 5xx answers 500); the cause goes only to the log | a 503 through `errorHandler` (would need an exception to D9) | firestore-connection |
| D22 | Readiness lists the root collections (`listCollections()`), bounded by a 3 s timeout | needs no document; cheap while there are few collections; the timeout bounds the SDK's retries | reading a fixed document | firestore-connection |
| D23 | `firebase-tools` is a dev dependency of `api/`; `npm --prefix api test` runs `node --test` inside `firebase emulators:exec` (Firestore and Auth) | the CLI version is pinned per checkout and `install` provides it; tests never reach a real project (TEST-5) | the CLI installed globally (unpinned, one more prerequisite) | firestore-connection |
| D24 | The rules are tested with a plain `fetch` to the emulator's REST endpoint | no dependency; "deny all" is all the rules say | `@firebase/rules-unit-testing` (a dev dependency plus the client SDK; may come with `realtime-today`) | firestore-connection |
| D25 | The catalog lives in Firestore collections written by `npm run seed:catalog`; the routes are public and read-only | data in the database the course requires; reused by `seed-data` and `deploy`; the catalog holds no user data | a static module in the API (no Firestore); a write at API startup (against D20) | chore-catalog-api |
| D26 | Catalog items carry keys only; the Romanian and English names live in `web/src/i18n/locales/catalog/` | one translation mechanism (D13, D16); short answers. `daily-digest` will need its own server-side copy | `{ ro, en }` in every item; a `?locale=` query | chore-catalog-api |
| D27 | Each template is one denormalized document with its whole tree; the list routes read one collection each | one read per route, no joins (DATA-3); the write command keeps the copies in sync | one bundle route; list routes only (onboarding would combine collections) | chore-catalog-api |
| D28 | Chores are read whole and sorted and filtered (`roomId`, `due`) in memory; never-due chores sort last | Firestore `orderBy` skips documents without the field; a household has tens of chores; no composite index | `orderBy('nextDueAt')` plus queries (drops never-due chores, needs indexes) | read-api |
| D29 | `due` (`overdue`, `today`, `upcoming`) is computed on the server by calendar day in the household's `timezone`, with `Intl.DateTimeFormat` | matches the badges of the web app; no client time-zone logic, no new dependency | `dueBefore=<ISO>` (time-zone logic in every client); Luxon or date-fns-tz (new dependency) | read-api |
| D30 | `choreCount` is read as stored; the write APIs maintain it | one read per route (DATA-3) | counting chores at read time (extra reads) | read-api |
| D31 | The UI library is Vuetify 4 (`vuetify` is the one runtime dependency; `vite-plugin-vuetify` is a development tool); its `mobileBreakpoint` is set to 960 px | the course's recommended library, with a ready sidebar, bottom navigation and breakpoints; Vuetify 4's default would switch at 1145 px | Tailwind v4 with hand-made components; plain CSS | web-layout-shell |
| D32 | Navigation icons are four inline-SVG components passed to `v-icon`; no icon package | an icon package would be a second runtime dependency (over the budget) | `@mdi/font` or `@mdi/js`; `lucide-vue-next` | web-layout-shell |
| D33 | Only one navigation is in the DOM (`v-if`/`v-else` on `useDisplay().mobile`); all text goes through vue-i18n, never Vuetify's own labels | no hidden duplicate links for assistive technology; one translation mechanism (D13) | CSS-only hiding of both navigations | web-layout-shell |
| D34 | Until sign-in, the web app's household ID comes from `VITE_DEMO_HOUSEHOLD_ID` in `web/.env.local` (TD-rooms-chores-views-1) | no fake ID in committed code; removed with `auth-web-google` and `onboarding-ui` | a hard-coded ID; an API route listing households (an open list leaks data) | rooms-chores-views |
| D35 | The chores list carries `due` on every chore, computed by the API (extends D29) | one request per page; no time-zone code in the browser | the web app calling `?due=` three times; the web app computing the badge from `nextDueAt` | rooms-chores-views |
| D36 | The chores store loads all of a household's chores once and filters by room in memory; the room page takes its room from the rooms list | one request each, shared by the Rooms, Room and (later) Today pages; a household has tens of chores (D28) | `?roomId=` per room page; `GET .../rooms/:roomId` for the room page | rooms-chores-views |
| D37 | Fixed recurrence is stored as an iCal RRULE string (no `DTSTART`) and computed with `rrule` 2.8 (the runtime dependency), wrapped in `recurrence.js`; rules run on floating days (a UTC-midnight date stands for a local day, no `tzid`), then `startOfDay` maps the day to the household's zone | RFC 5545, flexible, matches the later `ical-feed`; results do not depend on the machine's time zone | `{ weekdays }` / `{ monthDay }` maps (a custom format); `rrule-temporal` (bundles the Temporal polyfill); a hand-written RRULE subset | seed-data |
| D38 | Demo data comes from `@faker-js/faker` 10.6.0 (`fakerRO`, dev dependency pinned exactly) with a fixed seed, in a generator whose dates all derive from a given "now" | Romanian names; the same "now" gives the same data, so tests compare two runs; seeded output changes between Faker versions | hand-written fixed data (little variety) | seed-data |
| D39 | Two demo households with fixed IDs (`demo-apartment`, `demo-studio`); every run deletes them recursively and writes them again in batches of 500; other households are untouched | idempotent, and a stable `VITE_DEMO_HOUSEHOLD_ID`; a failed run is repaired by the next (batches are not atomic together) | N random households, or one per template (changing IDs, more data than needed) | seed-data |
| D40 | The seed takes room, appliance and chore names from the web's Romanian catalog locale (`web/src/i18n/locales/catalog/ro.json`) and refuses to run without `FIRESTORE_EMULATOR_HOST` or with a project ID that does not start with `demo-` (DATA-7) | the data a user who picks a template gets; demo data can never reach a real project | names written in the API; only the host guard | seed-data |
| D41 | `npm --prefix api run emulators` persists its data with `--import=../emulator-data --export-on-exit`; the test emulators stay in memory | the catalog and demo data survive a session; tests stay isolated | `emulators:export` by hand; no persistence (seed every session) | seed-data |
