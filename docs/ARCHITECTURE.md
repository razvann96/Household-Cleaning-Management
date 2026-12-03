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
