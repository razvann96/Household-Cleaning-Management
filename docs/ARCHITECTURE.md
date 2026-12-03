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
