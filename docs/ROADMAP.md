# Roadmap

Each item is one increment, developed as a task (see `AGENTS.md`). Status: planned or done.

The items follow the ten stages of the TIC final assignment (named at the start of each increment) and take their features from the product brief, `docs/PRODUCT_BRIEF.md`. Items 1–23 cover the mandatory stages 1–9; items 24–36 belong to stage 10: the bonus points first, then the rest of the brief's MVP.

| # | Slug | Increment | Status | Pull request |
| --- | --- | --- | --- | --- |
| 1 | api-foundation | Stage 1 · Express 5 app built by `createApp()` and a separate server entry point; configuration from environment variables (`node --env-file=.env`, `.env.example`); request logging; `helmet`; `GET /api/health`; JSON responses for unknown routes and errors; ESLint and `node:test` setup | done | https://github.com/razvann96/Household-Cleaning-Management/pull/1 |
| 2 | web-foundation | Stage 2 · Vue 3 project in `web/` created with create-vue (Vue Router, Pinia, Vitest, ESLint with oxlint, Prettier), demo content removed, Vite proxy from `/api` to the API, one HTTP client with `ApiError`, vue-i18n with Romanian and English messages, home page showing the API's health | done | https://github.com/razvann96/Household-Cleaning-Management/pull/2 |
| 3 | web-i18n | Stage 2 · A language switcher, the saved language choice and translation files per feature (vue-i18n with Romanian and English arrives with web-foundation) | done | https://github.com/razvann96/Household-Cleaning-Management/pull/3 |
| 4 | firestore-connection | Stage 3 · `api/src/db/firestore.js` (Admin SDK; `GOOGLE_APPLICATION_CREDENTIALS` or the emulator), `GET /api/health/ready` checks Firestore, `firestore.rules` denying all browser access, `firebase.json` with the Firestore and Auth emulators, API tests inside `firebase emulators:exec` | done | https://github.com/razvann96/Household-Cleaning-Management/pull/4 |
| 5 | chore-catalog-api | Stage 4 · Chore library in Romanian and English: room types, appliances, action categories and default chores (frequency, minutes, effort, notification level), plus home templates (studio, 2–3 room apartment, house); `GET /api/catalog/...` routes | done | https://github.com/razvann96/Household-Cleaning-Management/pull/5 |
| 6 | read-api | Stage 4 · GET routes for a household, its rooms (with appliances and chore counts) and its chores (filtered by room and due state), with 404s; open to any caller until authentication (placeholder TD-read-api-1) | done | https://github.com/razvann96/Household-Cleaning-Management/pull/6 |
| 7 | web-layout-shell | Stage 4 · Responsive, mobile-first app shell (sidebar on desktop, bottom navigation on mobile), reusable base components, placeholder pages Today, Rooms, History and Settings, a not-found page for unknown paths (KI-web-foundation-1), the language switcher (web-i18n) moved into the navigation; the UI library is chosen at scoping (Vuetify 4) | done | https://github.com/razvann96/Household-Cleaning-Management/pull/7 |
| 8 | rooms-chores-views | Stage 4 · Pinia stores for rooms and chores; Rooms page and Room page with the chores and their due badges; loading, empty and error states | done | https://github.com/razvann96/Household-Cleaning-Management/pull/8 |
| 9 | seed-data | Stage 5 · `npm --prefix api run seed`: demo households generated with Faker from the catalog templates (members, rooms, appliances, chores with fixed and elastic recurrence, 60 days of completions), written in batches through `firestore.js`, to the emulator by default; decides emulator data persistence (`--import`/`--export-on-exit`, not set by firestore-connection) | done | https://github.com/razvann96/Household-Cleaning-Management/pull/9 |
| 10 | auth-api | Stage 6 · `authenticate` middleware that verifies Firebase ID tokens with the Admin SDK; `PUT /api/me` creates or refreshes the profile, `GET /api/me` reads it (API-2, D43); `requireMember` on household routes (401, 404, 403); the demo members become Auth emulator users with profiles; `npm run token` for manual checks | done | https://github.com/razvann96/Household-Cleaning-Management/pull/10 |
| 11 | auth-web-google | Stage 6 · Firebase Authentication in the web app (Google sign-in; `web/.env.example` with the Firebase web configuration), auth store in Pinia, sign-in page, navigation guards, the ID token on every API call (closes KI-auth-api-1), `PUT /api/me` at sign-in, sign-out | done | https://github.com/razvann96/Household-Cleaning-Management/pull/11 |
| 12 | households-write-api | Stage 7 · `POST /api/households` from a catalog template (rooms, appliances and chores in one batch; a user can belong to several households), `PATCH` for the name and time zone (owner only); validation with field errors (400) | done | https://github.com/razvann96/Household-Cleaning-Management/pull/12 |
| 13 | rooms-write-api | Stage 7 · POST, PATCH and DELETE for rooms (a new room gets its room type's default chores; at most 30 per household); a rename updates the copies in the chores in one transaction; deleting a room that still has chores answers 409 unless `?cascade=true` (D59). Appliances split off to `appliances-write-api` | done | https://github.com/razvann96/Household-Cleaning-Management/pull/13 |
| 14 | appliances-write-api | Stage 7 · POST, PATCH and DELETE for a room's appliances, with their default chores, the copies in chores and the same 409 / cascade rule (split from `rooms-write-api`; resolves TD-rooms-chores-views-2 and -F1); an appliance is identified by its catalog type, one per room (D63) | done | https://github.com/razvann96/Household-Cleaning-Management/pull/14 |
| 15 | chores-write-api | Stage 7 · POST, PATCH and DELETE for chores: fixed, elastic or one-off recurrence, minutes, effort, importance, notification level, an assignee or the shared pool; `nextDueAt` computed on the server in the household's time zone | planned | |
| 16 | completions-api | Stage 7 · Mark a chore done, partly done, skipped or postponed, also for an earlier day, in a transaction that records who did it and moves `lastDoneAt` and `nextDueAt`; undo; mark a whole room done; minutes per member with `FieldValue.increment()` | planned | |
| 17 | daily-plan-api | Stage 7 · `GET /api/households/:householdId/plan/today`: the member's due chores that fit the day's time budget, ordered by relative lateness × importance (a pure, tested function); the time budget per weekday in the member's profile | planned | |
| 18 | onboarding-ui | Stage 8 · Onboarding: choose a home template, untick the rooms, appliances and chores you don't have, create the household | planned | |
| 19 | rooms-crud-ui | Stage 8 · Create, rename and delete rooms and appliances: dialogs, confirmation, the 409 case, store updates | planned | |
| 20 | chores-crud-ui | Stage 8 · Chore form for create and edit (recurrence, duration, effort, importance, notification level, assignee or pool), chore list, delete with confirmation | planned | |
| 21 | today-ui | Stage 8 · Today page: the daily plan within the time budget, one-tap and whole-room check-off, the four states, "did it yesterday", undo | planned | |
| 22 | member-settings-ui | Stage 8 · Member preferences: time budget per weekday, available days, language (saved in the profile; today only in the browser, web-i18n), digest time | planned | |
| 23 | validation-messages | Stage 9 · Client-side validation in every form with translated messages; the API's 400 field errors shown next to the fields; messages for 401, 403, 404, 409 and 500 | planned | |
| 24 | deploy | Stage 10 · Bonus +10: web app on Firebase Hosting, API on Cloud Run or another host, Firestore rules and indexes deployed, production configuration documented; `firestore.indexes.json` and the readiness check against the real project (firestore-connection) | planned | |
| 25 | history-infinite-scroll | Stage 10 · Bonus +5: completion history per chore, room and person, with cursor pagination in the API and infinite scroll in the web app | planned | |
| 26 | chores-multi-sort | Stage 10 · Bonus +5: chore list sorted by several criteria chosen in the UI (due date, importance, room, duration) | planned | |
| 27 | realtime-today | Stage 10 · Bonus +5: real-time Today page with read-only Firestore listeners for household members, security rules updated; writes stay in the API | planned | |
| 28 | household-invites | Stage 10 · Invitations by link, QR code or e-mail with expiry and revocation, joining in a transaction, owner and member roles, leaving, removing a member, transferring ownership, switching between households | planned | |
| 29 | vacation-mode | Stage 10 · Vacation mode: pause the household and resume without a pile of overdue chores | planned | |
| 30 | calendar-view | Stage 10 · In-app calendar (day, week, month) with the planned chores | planned | |
| 31 | pwa-install | Stage 10 · Installable PWA (manifest, a service worker that never caches the API), install step in onboarding, with the iPhone instructions | planned | |
| 32 | completion-photo | Stage 10 · Bonus +5: optional photo when a chore is done, stored in Firebase Storage through the API | planned | |
| 33 | account-data-export | Stage 10 · GDPR: export my data, delete my account, clear rules for the shared household data when a member leaves | planned | |
| 34 | e2e-smoke | Stage 10 · End-to-end smoke test (sign in, household, chores, check-off) on the emulators; final usage instructions | planned | |
| 35 | daily-digest | Stage 10 · One daily digest at the chosen time (web push or e-mail), quiet hours and a daily notification cap | planned | |
| 36 | ui-ux-polish | Stage 10 · UI and UX only, no new data: more icons (rooms, appliances, chore actions), clearer visual states and small interaction comforts; inspiration from the competitors in `docs/PRODUCT_BRIEF.md` ("Concurența": Tody, Sweepy, Home Routines, OurHome), also at https://claude.ai/artifact/3N2FPJ88YiWPExoDT5Bvs5 | planned | |

## Follow-ups

Items found while working on other tasks, not yet scheduled.

| Slug | Description | Found in |
| --- | --- | --- |
| web-theme | A custom Vuetify theme and dark mode, if wanted after the first pages exist | `web-layout-shell` |
| onboarding-exclusions | `POST /api/households` accepts unticked rooms, appliances and chores (before or with `onboarding-ui`) | `households-write-api` |
| romanian-plurals | A Romanian `pluralRules` entry for vue-i18n, so counts of 20 and more read "20 de aparate" (TD-rooms-chores-views-F2) | `rooms-chores-views` |
| adaptive-frequencies | Frequency suggestions from the real intervals and skips, applied only after confirmation; a minimum hygiene threshold | `docs/PRODUCT_BRIEF.md` (v2) |
| consumables | Household inventory with approximate levels, depletion prediction, shared shopping list, store search links | `docs/PRODUCT_BRIEF.md` (v2) |
| zone-owners | An owner per zone (products included), optional effort balance, swap requests, activity feed | `docs/PRODUCT_BRIEF.md` (v2) |
| seasonal-maintenance | Seasonal chores and maintenance beyond cleaning (filters, smoke detector batteries, boiler checks) | `docs/PRODUCT_BRIEF.md` (v2) |
| ical-feed | A personal iCal (ICS) feed for Google, Apple or Outlook Calendar | `docs/PRODUCT_BRIEF.md` (v2) |
| guest-and-session-modes | "Guests arrive in 2 hours" and "I have 30 minutes now" modes | `docs/PRODUCT_BRIEF.md` (v2) |
| magic-link | E-mail magic-link sign-in for people without a Google account | `docs/PRODUCT_BRIEF.md` (v2) |
| v3-ideas | Native app, barcode and receipt OCR, calendar and weather, robot vacuum, children and cleaner roles, optional AI | `docs/PRODUCT_BRIEF.md` (v3) |
