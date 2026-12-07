# Household Cleaning

A calm web app for the chores of a shared home: rooms and appliances from ready-made templates, chores with fixed or elastic recurrence, a daily plan that fits each member's time budget and a vacation mode, in Romanian and English. It is the final individual project for the TIC course. The product brief is in `docs/PRODUCT_BRIEF.md` and the plan in `docs/ROADMAP.md`; "Household Cleaning" is a working title.

## Features

| Feature | Interface | Since |
| --- | --- | --- |
| Health check: `{ "status": "ok", "uptimeSeconds": <integer> }`, without touching any database | `GET /api/health` | api-foundation |
| Errors as JSON `{ "error": "<message>" }`: 404 for unknown routes, 400 for invalid JSON, 413 for a JSON body over 100 kB, 500 for any unexpected error (the stack trace goes only to the server log) | every API route | api-foundation |
| Security headers (helmet) on every response and one log line per request (morgan, `dev` format) | every API route | api-foundation |
| Readiness check: 200 `{ "status": "ready" }` when Firestore answers within 3 s; otherwise 503 `{ "error": "Database unavailable" }` (no project ID, a failed check or a timeout; the cause goes only to the server log). The API starts without any Firebase configuration | `GET /api/health/ready` | firestore-connection |
| Firestore security rules that deny every read and write from browsers; only the API reaches the database, through the Admin SDK | `firestore.rules` | firestore-connection |
| Local Firebase emulators (Firestore on 8080, Auth on 9099, Emulator UI on 4000, all on 127.0.0.1) for the project `demo-household-cleaning`; the API tests run inside them, in memory. `run emulators` imports `emulator-data/` (repository root, git-ignored) at start and exports to it when stopped with Ctrl+C, so the data survives between sessions | `npm --prefix api run emulators`, `npm --prefix api test` | firestore-connection, seed-data |
| Demo data command: writes two households to the emulator, `demo-apartment` (apartment template, 7 rooms, 3 members) and `demo-studio` (studio template, 4 rooms, 1 member), with Romanian room and chore names from the catalog, appliances, chores with elastic recurrence or a fixed iCal RRULE (weekly `BYDAY`, monthly `BYMONTHDAY`), an assignee or the shared pool, 60 days of completions (done, partial, skipped, postponed), `lastDoneAt` and `nextDueAt` (overdue, today and upcoming chores). Each demo member (uids `demo-apartment-1`…`3`, `demo-studio-1`) also gets an Auth emulator user (name, `<uid>@example.com`) and a `users/{uid}` profile listing its household. Each run deletes and rewrites only the two demo households and updates the demo users; other data stays. Refuses to run (exit 1, nothing written) without `FIRESTORE_EMULATOR_HOST`, with a project ID that does not start with `demo-`, or without `FIREBASE_AUTH_EMULATOR_HOST` | `npm --prefix api run seed` | seed-data, auth-api |
| Token command: prints only the ID token of an existing Auth emulator user, for curl. Refuses (exit 1) without a uid, without `FIREBASE_AUTH_EMULATOR_HOST`, with a project ID that does not start with `demo-`, or for a uid that does not exist in the Auth emulator | `npm --prefix api run --silent token -- <uid>` | auth-api |
| Authentication: `/api/me` and every household route need `Authorization: Bearer <Firebase ID token>`, verified with the Admin SDK; a missing, malformed, forged or expired token answers 401 `{ "error": ... }` before any data is read. Tokens never appear in the logs. The catalog and health routes stay public | every `/api/me` and `/api/households/...` route | auth-api |
| Profile: `PUT /api/me` (body ignored) creates the caller's profile, 201 with `Location: /api/me` and `{ id, displayName, email, locale: "ro", householdIds: [] }`, or refreshes the name and e-mail from the token (200). `GET /api/me` returns the profile, or 404 `{ "error": "Profile not found" }` without writing. `PATCH /api/me` `{ timeBudget: { mon, tue, wed, thu, fri, sat, sun } }` (all seven, integer minutes 0–600, no other key) stores the member's time budget per weekday and answers 200 with the profile, which then includes `timeBudget` (absent until set); unknown body fields are dropped; 400 `{ error: "Invalid profile", fields }` with `fields.timeBudget`, or `fields.body` when there is no `timeBudget`, before any read; 404 without a profile, nothing created | `GET /api/me`, `PUT /api/me`, `PATCH /api/me` | auth-api, daily-plan-api |
| Today's plan, for members only (401, then 404 or 403 as the other household routes): `{ day, budget, used, left, chores, later }`. `day` is today in the household's time zone; `budget` the caller's `timeBudget` for that weekday, else 30 minutes; `used` the minutes of the caller's completions since local midnight (any status); `left = max(0, budget − used)`. The candidates are the chores due today or overdue that are assigned to the caller or to the shared pool (a pool chore can appear in several members' plans), ranked by priority = (days late + 1) / period days × importance (period: elastic `everyDays`; fixed `FREQ` days × `INTERVAL` / number of `BYDAY` days; one-off 7), ties by more days late, fewer minutes, chore ID; each chore that fits the minutes still left goes into `chores`, the others into `later`, both in ranked order. Every entry is the chore as the chores list returns it, with `due` and `priority` | `GET /api/households/:householdId/plan/today` | daily-plan-api |
| Settings page with a "New household" link to onboarding and a "system status" block that calls the API's health check and shows "checking", "API is working" with the uptime, or "API unreachable" (it was the home page until `web-layout-shell`) | `http://localhost:5173/settings` | web-foundation, web-layout-shell, onboarding-ui |
| Responsive app shell (Vuetify 4), shown only to a signed-in user: from 960 px wide up a sidebar, below it a top bar plus a bottom navigation (links at least 44 px high), with Today, Rooms, History and Settings; each link has an icon and a visible label, the current page has `aria-current="page"` and is bold. The navigation shows the user's name (or e-mail) and a sign-out button; a failed sign-out shows a translated message and keeps the page. History is a placeholder ("This page will be available soon") until its task | every page; routes `/`, `/rooms`, `/history`, `/settings` | web-layout-shell, rooms-chores-views, auth-web-google, today-ui |
| Today page: today's plan for the current household (`GET .../plan/today`): the minutes left, the budget and the minutes done, then one row per planned chore with its title, an Overdue / Today badge, room · minutes and a 44 px Done button named "Done: {title}"; the chores that do not fit sit in a collapsed "If you have more time (N)" section (absent when there are none), and "No chore fits the time left today." shows when only those remain. Done sends `POST .../chores/:choreId/completions` `{ "status": "done" }` (the button is disabled while it runs, so a double tap sends one request); the row leaves at once, the plan is fetched again from the API and a snackbar "{title} done" offers Undo for about 8 s (paused while hovered; a second Done restarts it). Undo sends `DELETE .../completions/:completionId` and fetches the plan again; a 404 counts as undone. Next to Done each row (also in "If you have more time") has a 44 px ⋮ menu labelled "Actions for {title}" with Partly done (`{ "status": "partial" }`, the API records half the minutes), Skip (`{ "status": "skipped" }`), Postpone… and Did it yesterday (`{ "status": "done", "on": <the plan's day − 1> }`). Postpone… opens a dialog with Tomorrow, In 3 days, Next week and a date field limited to tomorrow … +30 days from the plan's day; it sends `{ "status": "postponed", "until" }`, and a day outside the range shows an error and sends nothing. Each action works like Done: the row leaves, the plan is fetched again and the snackbar names the action ("{title} skipped", "{title} postponed to Thu, Dec 10", …) with Undo. Done and ⋮ are disabled while the row's request runs. A failed action keeps the row and shows one translated message; a 409 says something was already recorded today (or yesterday, for Did it yesterday) and fetches the plan again; a failed Undo shows one translated message. Loading, error with "Try again", and "Nothing due today." states. Whole-room check-off comes with `today-room-checkoff`; Undo is gone after the snackbar closes or a reload | `http://localhost:5173/` | today-ui, today-more-states |
| Google sign-in: a public sign-in page with a "Continue with Google" popup (the Auth emulator popup in development) and the language switcher; after the popup the web app calls `PUT /api/me` and, if that fails, signs the user out again. Today, Rooms, Room, History, Settings and Onboarding need a signed-in user: a signed-out visitor goes to `/sign-in?redirect=<path>` and returns there after signing in (only internal paths; `//host` and `/\host` lead to Today). A closed or blocked popup and a failed sign-in show translated errors. Every API request carries `Authorization: Bearer <ID token>` while signed in; the token is never stored | `http://localhost:5173/sign-in` | auth-web-google |
| Current household: on the first protected page after sign-in or a reload, the web app reads the profile (`GET /api/me`, once per user) and uses the newest of its `householdIds`; an older household stays hidden until `household-invites` (KI-onboarding-ui-2). A signed-in user without a household is sent from every protected page to Onboarding. If the profile cannot be loaded, protected pages show a translated error with a "Try again" button instead of the page, and never send the user to Onboarding | every protected page | onboarding-ui |
| Onboarding from a home template: the templates (Studio, 2–3 room apartment, House) as cards with their room counts, smallest first (mouse or keyboard: Enter, Space); after a choice a name field prefilled with the template's translated name, checked like the API (trimmed, 1–60 characters, message next to the field, nothing sent), and a create button that sends `POST /api/households` with the name, the template, the browser's time zone and the UI language (one request at a time). The new household becomes current and Rooms opens with its rooms; a 409 (10 owned households) or another failure shows one translated message and changes nothing. With a household already, a back link to Rooms. Needs `npm --prefix api run seed:catalog` (KI-onboarding-ui-1); every room, appliance and chore of the template is created (unticking comes with `onboarding-tick-list`) | `http://localhost:5173/onboarding` | onboarding-ui |
| Rooms page: one card per room of the current household, with its name, translated type, appliance count and chore count, each opening its room; loading, empty and error states (the API's message is never shown). An "Add room" button (also with no rooms) opens a dialog: a room type from the 9 translated catalog types and a name prefilled with the type's translated name (a name the user typed is kept when the type changes), checked like the API (trimmed, 1–60 characters, message next to the field, nothing sent); Save sends `POST .../rooms` with the type, the name and the UI language, then opens the new room's page with its default chores. A 409 (30 rooms or 400 chores), a 404 or another failure shows one translated message in the dialog and changes nothing | `http://localhost:5173/rooms` | rooms-chores-views, auth-web-google, onboarding-ui, rooms-crud-ui |
| Room page: the room's appliances as chips (each by its name, or the translated catalog name of its type when the name is empty), and its chores in due order, each with title, minutes, effort, its repeat ("every N days", "One-off" or "On fixed days"), last-done date in the household's time zone or "never done", and an Overdue / Today / Upcoming badge; an unknown room shows "Room not found" with a link back to Rooms. Rename opens a dialog with the current name focused (same check; the title and the chores' room names change at once). Delete opens a confirmation naming the room and its chore count, with Cancel focused: with no chores "Delete room" sends a plain `DELETE`, with N chores "Delete room and N chores" sends `?cascade=true`; if the count was stale (409), the chores reload and the dialog stays open with the new count, so nothing is deleted without a second confirmation. After a delete the page goes back to Rooms. Appliances: each chip opens a menu with Rename and Delete (keyboard: Enter opens it, arrows move); an "Add appliance" button after the chips (also with none; disabled once the room has all 15 catalog types) opens a dialog with the translated types the room does not have yet and a name prefilled with the type's translated name. The name is checked like the API (trimmed, 1–60 characters, message next to the field, nothing sent). Save sends `POST .../rooms/:roomId/appliances` with the type, the name and the UI language: the chip appears and the chores reload with the appliance's catalog chores. Rename opens the dialog with the shown name and sends `PATCH .../appliances/:type`: the chip and the room's chores of that appliance show the new name without a reload. A 409 (type already there, 400 chores), a 404 or another failure shows one translated message in the dialog and changes nothing; while the add dialog is open its type list stays as it was when it opened. Delete opens a confirmation naming the appliance and the number of its chores on the page, with Cancel focused: with no chores it sends a plain `DELETE .../appliances/:type`, with N chores "Delete appliance and N chores" sends `?cascade=true`; the chip and its chores disappear without a reload and the type is offered again by "Add appliance". A stale count (409) reloads the chores and keeps the dialog open with the new count; a 404, a network failure or a failed reload shows one translated message and changes nothing. Chores: an "Add chore" button (also with none) opens a dialog with a title, the repeat (every N days, 7 by default, or one-off), minutes (15) and the assignee (the shared pool or a member); the fields are checked like the API (title 1–80 characters, 1–365 days, 1–240 minutes, messages next to the fields, nothing sent), and Save sends `POST .../chores`: the chore joins the list in due order with its badge and the Rooms card counts one more, without a reload. Each row has one ⋮ button (44 px, labelled "Actions for {title}") whose menu offers Edit and Delete. Edit opens the same dialog prefilled and sends `PATCH .../chores/:choreId` with only the changed fields (nothing when unchanged); a fixed-rule chore shows its repeat read-only and keeps its rule. Both dialogs have a "More options" section, collapsed at every opening (Enter or Space on its header opens it): effort (light, medium, heavy) and importance (low, normal, high) as 44 px three-button toggles, notifications (never, daily digest, push; only stored for now), the appliance (None or one of the room's, by name) and a due day (a date field limited to today up to 730 days ahead, in the household's time zone). A new chore starts at medium, normal, daily digest and None, and without a due day it is due today; its POST carries `title`, `roomId`, `recurrence`, `minutes`, `assignee`, `effort`, `importance`, `notify`, `applianceType` and `dueOn` only when a day is picked. An edit shows the stored values and an empty due day with a hint naming the current next due day ("not scheduled" when it has none): left empty, the schedule stays, so an overdue chore saves without a new day; a picked day is always sent and reschedules the chore (a fixed chore to its first rule day on or after it); appliance None removes the link. The new fields are checked like the API; a local or API error on one of them shows next to its field and opens the section. A 409 (400 chores), a 404 or another failure shows one translated message in the dialog and changes nothing. Delete opens a confirmation naming the chore and saying that its history of completions stays, with Cancel focused; confirming sends `DELETE .../chores/:choreId`: the row disappears and the Rooms card counts one less, without a reload. A 404 (already deleted) counts as deleted; a network failure, 403 or 500 keeps the dialog open with one translated message and changes nothing | `http://localhost:5173/rooms/:roomId` | rooms-chores-views, auth-web-google, rooms-crud-ui, appliances-crud-ui, appliance-delete-ui, chores-crud-ui, chore-delete-ui, chore-form-more-options |
| Not-found page for any unknown path, inside the shell, with a link back to Today | any other path, for example `/nope` | web-layout-shell |
| Reusable `BasePage` (title and content) and `BaseState` (loading, empty or error message with the right ARIA role) components | `web/src/components/` | web-layout-shell |
| Language switcher: RO and EN buttons inside the navigation (sidebar, or the top bar on small screens); the texts change without a reload, `<html lang>` follows the language, and the choice is saved in the browser (`localStorage`, key `household-cleaning.locale`) for the next visit. Romanian when nothing valid is saved; with storage blocked the switch still works for the visit | navigation of every page | web-i18n, web-layout-shell |
| Chore catalog, public and read-only: 9 room types, 15 appliances, 10 action categories, 54 default chores (elastic recurrence, minutes, effort 1–3, importance 1–3, notify `never`/`digest`/`push`) and 3 home templates (studio, apartment, house), by stable keys; 404 `{ "error": "Template not found" }` for an unknown or malformed template ID, `[]` for an unwritten catalog | `GET /api/catalog/room-types`, `/appliances`, `/actions`, `/chores`, `/templates` (summaries, no chores), `/templates/:templateId` (whole tree) | chore-catalog-api |
| Catalog command: writes the library to Firestore (the emulator by default), document ID = key; running it twice gives the same result | `npm --prefix api run seed:catalog` | chore-catalog-api |
| Romanian and English name for every catalog key, in the web app and in an API copy that a test keeps equal to it (the API names new households and the demo data from its copy) | `web/src/i18n/locales/catalog/{ro,en}.json`, `api/src/catalog/names/{ro,en}.json` | chore-catalog-api, households-write-api |
| Create a household: `POST /api/households` `{ name, timezone, templateId, locale? }` (template `studio`, `apartment` or `house`) writes, in one transaction, the household with the caller as `owner`, its rooms (`kitchen`, `bedroom-2`, …) with appliances and `choreCount`, its chores (`assignee` and `lastDoneAt` `null`) and the new ID in the caller's `householdIds`; 201 with `Location: /api/households/<id>` and the household. Names in `locale` (`ro` or `en`), else in the profile's language. First due days are spread over each chore's first interval (daily chores today), at local midnight in the household's time zone. The name is trimmed (1–60 characters), the time zone must be an IANA name and is stored in canonical form (`europe/bucharest` → `Europe/Bucharest`); unknown fields are ignored. 400 `{ error, fields }` names each invalid field and writes nothing; 409 without a profile (`PUT /api/me` first) or when the caller already owns 10 households | `POST /api/households` | households-write-api |
| Edit a household, owner only: `PATCH` `{ name?, timezone? }` changes only the given fields (same checks; an empty body answers 400); a time zone change keeps every chore due on the same calendar day, at local midnight in the new zone (also `lastDoneAt`). 401, then 404 or 403 (not a member), then 403 `{ "error": "Only the household owner can do this" }`, then 400 | `PATCH /api/households/:householdId` | households-write-api |
| Rooms, for any member (no owner check): `POST` `{ type, name?, locale? }` adds a room of a catalog room type (name trimmed, 1–60 characters, default the type's catalog name in `locale`, else the profile's language) with an auto-ID, `appliances: []` and its room type's default chores, first due days staggered among the new room's chores only (D55); 201 with `Location` and the room. `PATCH` `{ name }` renames it and, in the same transaction, the room's copy in every chore (completions keep the old name); 200 with the room. `DELETE` answers 204 for a room without chores, 409 while it has chores, unless `?cascade=true` (exactly), which deletes the room and its chores and keeps the completions. At most 30 rooms per household (409). 400 `{ error, fields }` before any read; 401, then 404 or 403 for the household, then 404 for an unknown or malformed room | `POST /api/households/:householdId/rooms`, `PATCH` and `DELETE .../rooms/:roomId` | rooms-write-api |
| Appliances, for any member: a room has at most one appliance per catalog type, identified by that type. `POST` `{ type, name?, locale? }` adds a catalog appliance (name trimmed, 1–60 characters, default the type's catalog name in `locale`, else the profile's language) with its catalog chores (`appliance` copy, `lastDoneAt` `null`, first due days staggered among the new chores only); 201 with `Location: .../appliances/<type>` and the whole room; 409 when the room already has that type. `PATCH` `{ name }` renames it and, in the same transaction, the appliance's copy in the room's chores of that type (completions keep the old name); 200 with the room. `DELETE` answers 204 for an appliance without chores, 409 while it has chores, unless `?cascade=true` (exactly), which deletes it and its chores and keeps the completions. `choreCount` stays equal to the room's chores. 400 `{ error, fields }` before any read; 401, then 404 or 403 for the household, then 404 for an unknown room, a non-catalog type or a type the room does not have | `POST /api/households/:householdId/rooms/:roomId/appliances`, `PATCH` and `DELETE .../appliances/:type` | appliances-write-api |
| Chores, for any member: `POST` `{ title, roomId, recurrence, applianceType?, action?, minutes?, effort?, importance?, notify?, assignee?, dueOn? }` adds a custom chore with an auto-ID. `title` trimmed, 1–80 characters; `recurrence` `{ type: "elastic", everyDays }` (integer 1–365), the one-off `{ type: "once" }` or `{ type: "fixed", rule }`, an iCal RRULE from an allow-list: at most 200 characters, uppercase `NAME=value` parts joined by `;` (no `RRULE:` prefix, spaces or repeated parts), `FREQ` `DAILY`, `WEEKLY`, `MONTHLY` or `YEARLY`, and optionally `INTERVAL` 1–99, `BYDAY` (`MO`…`SU`; ordinals such as `1SA` or `-1FR` only with `MONTHLY`/`YEARLY`), `BYMONTHDAY` (1–31 or −31 to −1), `BYMONTH` 1–12 and `BYSETPOS` (±1–366, only with another BY part); any other part (`COUNT`, `UNTIL`, `DTSTART`, times) answers 400. A fixed chore is first due on the first rule day on or after `dueOn` (else today), stored as `recurrence.since`, which keeps `INTERVAL` in phase; a client-sent `since` is ignored, and a rule with no day in the next 730 days answers 400; `applianceType` an appliance of that room (default `null`), `action` a catalog action key (`null`), `minutes` integer 1–240 (15), `effort` and `importance` integer 1–3 (2), `notify` `never`, `digest` or `push` (`digest`), `assignee` a member uid or `null` for the shared pool (`null`); `dueOn` (`YYYY-MM-DD`, from today to 2 years ahead in the household's time zone) sets the first due day, else the chore is due today; `nextDueAt` is local midnight of that day. The chore stores copies of the room's and appliance's names; 201 with `Location: .../chores/<id>` and the chore as the chores list returns it (with `due`). `PATCH` changes only the given fields of `title`, `action`, `recurrence`, `minutes`, `effort`, `importance`, `notify`, `assignee`, `dueOn`, `roomId` and `applianceType`, with the same checks (no defaults; other fields, `lastDoneAt` and `nextDueAt` included, are ignored; nothing left to change answers 400 `fields.body`), and answers 200 with the chore as the list returns it. `dueOn` sets the next due day (fixed: the first rule day on or after it, the new `since`); a new `recurrence` without `dueOn` reschedules from history: elastic from `lastDoneAt` (it may become overdue), fixed from its first rule day from today, otherwise `nextDueAt` stays; resending the same rule changes nothing. `roomId` and `applianceType` move the chore (same ID; a room change without `applianceType` clears the appliance); the room and appliance copies follow, and completions keep the old title and room. Adding an appliance again never overwrites a chore moved out of its room: the new catalog chore gets an auto-ID. `DELETE` answers 204 and keeps the chore's completions. POST, PATCH and DELETE keep each room's `choreCount` equal to its chores. 400 `{ error, fields }` names every invalid field before any read; a `roomId` not in the household or an `applianceType` the room does not have answers 400 on that field and writes nothing; 401, then 404 or 403 for the household, then 404 `Chore not found` for an unknown or malformed chore ID. At most 400 chores per household: a chore, room or appliance POST that would pass it answers 409 `A household has at most 400 chores` | `POST /api/households/:householdId/chores`, `PATCH` and `DELETE .../chores/:choreId` | chores-write-api, chores-fixed-rules, chores-edit-api |
| Complete a chore, for any member: `POST` `{ status, on?, minutes?, until? }` records a completion by the caller and moves the chore's schedule in one transaction. `status`: `done` (minutes the chore's) and `partial` (half, rounded) set `lastDoneAt` to the completion and `nextDueAt` to the next due day after it; `skipped` moves only `nextDueAt`, from that day, with 0 minutes; `postponed` sets `nextDueAt` to local midnight of `until` (`YYYY-MM-DD`, tomorrow to 30 days ahead, default tomorrow), 0 minutes. `on` (`YYYY-MM-DD`, from 7 days ago to today in the household's time zone, default today) records an earlier day at local noon; a day before the chore's current `lastDoneAt` day is only recorded and moves nothing. `minutes` (integer 0–600) overrides the default for `done` and `partial` only; `until` counts only for `postponed`; unknown fields are ignored. A fixed chore is next due on its first rule day after the completion day, counted from `recurrence.since` (`since` itself when completed before it), or never (`nextDueAt` `null`) when no day comes in about 2 years; a one-off chore is never due again. The minutes are added to `households/<id>/stats/<YYYY-MM>.minutes.<uid>` (month of the completion day). 201 with `Location: .../completions/<choreId>--<day>` and `{ completion: { id, chore, room, by, status, doneAt, minutes }, chore }` (the chore as the list returns it, with `due`); a second completion for the same chore and day answers 409 `The chore already has a completion on that day` and changes nothing. 400 `{ error: "Invalid completion", fields }` (`status`, `on`, `minutes`, `until`) before any read; 401, then 404 or 403 for the household, then 404 `Chore not found` | `POST /api/households/:householdId/chores/:choreId/completions` | completions-api |
| Undo a completion, for any member, of any completion and age: `DELETE` the POST's `Location` answers 204 without a body and, in one transaction, deletes the completion, subtracts its minutes from its author's value in `stats/<YYYY-MM>` (month of the completion day, never below 0) and gives the chore back its `lastDoneAt` and `nextDueAt` from before the completion, but only while the chore still holds the values that completion set; after a later completion, a PATCH or a time zone change the schedule stays (undoing completions newest first restores each earlier state). Seed completions and a deleted chore's completions are only deleted, with their minutes. 401, then 404 or 403 for the household, then 404 `Completion not found` for an ID that is not `<choreId>--<YYYY-MM-DD>` with a real date, or an unknown or already undone completion | `DELETE /api/households/:householdId/chores/:choreId/completions/:completionId` | completions-undo |
| Complete a room, for any member: `POST` `{ chores: [{ id, status }], minutes? }` records today's completion (household time zone) of each listed chore, by the caller, in one transaction, each as the single POST would: `status` `done` (the chore's minutes) or `skipped` (0 minutes, only `nextDueAt` moves). `minutes` (integer 0–600) is the room's time, split over the recorded done chores in proportion to their default minutes (largest remainder: the shares always add up to it; all defaults 0 split equally); a skipped chore gets none. A listed chore already completed today is left out and returned in `skipped`. The month's minutes grow once, by the recorded sum. 201 `{ completions, chores, skipped }` without `Location` (each completion's ID is in the body), 200 when nothing was recorded; each completion is undone alone with the single `DELETE`. 400 `{ error: "Invalid completion", fields }` before any read: 1–100 chores, unique IDs, status `done` or `skipped`, `minutes` an integer 0–600; then 400 `fields.chores` when a chore is unknown or its stored room is another (nothing written for any chore); 401, then 404 or 403 for the household, then 404 `Room not found` | `POST /api/households/:householdId/rooms/:roomId/completions` | room-completions |
| Read routes, for members only: without a valid token 401, for an unknown or malformed household 404, for a caller who is not in the household 403 `{ "error": "Not a member of this household" }`. They return a household (without `memberIds`), its rooms (with `appliances` and the stored `choreCount`, by name) or one room, and its chores sorted by `nextDueAt` (never-due last, dates as ISO 8601 strings), each with `due` (`overdue`, `today`, `upcoming`, or `null` when never due; calendar day in the household's time zone), with `?roomId=<id>` and `?due=overdue\|today\|upcoming`. Unknown or malformed IDs answer 404, an invalid `due` 400 with `fields.due` | `GET /api/households/:householdId`, `.../rooms`, `.../rooms/:roomId`, `.../chores` | read-api, rooms-chores-views, auth-api |
| Development proxy: the web dev server forwards `/api` to the API on port 3000, so the browser stays on one origin and the API needs no CORS | `http://localhost:5173/api/*` | web-foundation |

## Requirements

- Node.js 22.18 or a later 22.x, or 24.12 or newer, with npm (the range in `web/package.json`)
- Java (JDK 21) on `PATH`, for the Firebase emulators that `npm --prefix api test` and `npm --prefix api run emulators` start; on Windows: `winget install EclipseAdoptium.Temurin.21.JDK`, then open a new terminal. The first emulator run downloads the emulator files once (Internet needed); the Firebase CLI comes with `npm --prefix api ci`
- A real Firebase project with Cloud Firestore and Authentication (Google sign-in): not needed for development and tests, which use the emulators (the Auth emulator included); needed for `deploy`
- Git and the GitHub CLI (`gh`), for the pull requests of the workflow

## Setup

```bash
npm --prefix api ci
cp api/.env.example api/.env      # PowerShell: Copy-Item api/.env.example api/.env
npm --prefix web ci
cp web/.env.example web/.env.local  # PowerShell: Copy-Item web/.env.example web/.env.local
```

## Configuration

| Setting | Meaning | Default |
| --- | --- | --- |
| `api/.env` | API settings, created from `api/.env.example` and read by `npm --prefix api run dev`; the file must exist | none |
| `PORT` (in `api/.env`) | port of the API, an integer from 1 to 65535; any other value stops the startup with a message naming `PORT`; the web app's proxy expects 3000 | 3000 |
| `FIREBASE_PROJECT_ID` (in `api/.env`) | Firebase project of the API; the example's `demo-household-cleaning` works only with the emulators, and must equal the emulators' project (`.firebaserc`), or emulator tokens fail with 401. Unset or empty: the API still starts, and `/api/health/ready` answers 503 | none (example: `demo-household-cleaning`) |
| `FIRESTORE_EMULATOR_HOST` (in `api/.env`) | address of the Firestore emulator, read by the Admin SDK; remove the line to use the real project | none (example: `127.0.0.1:8080`) |
| `FIREBASE_AUTH_EMULATOR_HOST` (in `api/.env`) | address of the Auth emulator, read by the Admin SDK: while it is set, the API accepts emulator (unsigned) tokens, so remove it for the real project (TD-auth-api-F2). `run seed` and `run token` refuse to run without it. An `api/.env` created before `auth-api` needs this line added | none (example: `127.0.0.1:9099`) |
| `GOOGLE_APPLICATION_CREDENTIALS` (in `api/.env`) | real project only: path of the service-account key, which stays outside the repository; read by the Admin SDK | none (commented out in the example) |
| `web/.env.local` | web app settings, created from `web/.env.example`, git-ignored, read by Vite in every mode; restart the web dev server after a change. A `web/.env.local` created before `auth-web-google` needs the `VITE_FIREBASE_*` lines added; a `VITE_DEMO_HOUSEHOLD_ID` line left from before `onboarding-ui` is ignored and can be deleted | none |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` (in `web/.env.local`) | Firebase web configuration (public values, built into the bundle). With the emulators the API key can be any string, but the project ID must be the emulators' project (`demo-household-cleaning`), or the API answers 401 | none (example: `demo-key`, `demo-household-cleaning.firebaseapp.com`, `demo-household-cleaning`) |
| `VITE_FIREBASE_AUTH_EMULATOR_HOST` (in `web/.env.local`) | development only: address of the Auth emulator; the dev server signs in through it, a production build never does. Remove it to use the real project | none (example: `127.0.0.1:9099`) |

## Run

```bash
npm --prefix api run emulators    # Firestore and Auth emulators, Emulator UI on http://127.0.0.1:4000; data kept in emulator-data/
npm --prefix api run seed:catalog # the chore catalog (once, or after a change to catalog.json); onboarding lists its templates
npm --prefix api run seed         # the demo households demo-apartment and demo-studio
npm --prefix api run dev          # API on http://localhost:3000/api, with api/.env loaded
npm --prefix web run dev          # web app on http://localhost:5173, /api proxied to the API on port 3000
```

Start the emulators first (with `api/.env` from the example, the API and both seed commands use them), then write the catalog and the demo households, then the API and the web app. Open `http://localhost:5173`: it asks you to sign in. In the Auth emulator popup choose "Add new account", type a demo member's e-mail, for example `demo-apartment-1@example.com`, and the member's name (left blank, it replaces the seeded name, KI-auth-web-google-1); a later sign-in picks the account from the list. A demo member sees its seeded household; any other new account lands on Onboarding, which needs the catalog (`run seed:catalog`). For curl, `run token` prints a demo member's token. Stop the emulators with Ctrl+C: they export their data to `emulator-data/` first (on Windows, answer `N` to "Terminate batch job?", which appears after the export), and the next `run emulators` imports it; delete the folder to start empty. Start the emulators before `run seed`: without them it waits with no output (KI-seed-data-1). `npm --prefix web run build` builds the web app into `web/dist/`.

`npm --prefix api start` runs the API without loading `api/.env`. Ctrl+C stops the API cleanly: it prints `SIGINT received, shutting down`, closes the port and exits with code 0 (after 10 seconds it exits with code 1 if a request is still open).

## Test

```bash
npm --prefix api test                       # node:test inside the Firestore and Auth emulators (needs Java); needs no api/.env
npm --prefix api run lint                   # ESLint and Prettier; prints nothing when all is well
npm --prefix api run format                 # rewrites the files in Prettier's format
npm --prefix web run test:unit -- --run     # Vitest, runs once and exits
npm --prefix web run lint                   # oxlint, ESLint and prettier --check; changes no file
npm --prefix web run format                 # rewrites the web files in Prettier's format
```

### Manual checks

#### Web app

With `npm --prefix api run dev` and `npm --prefix web run dev` running. From `auth-web-google` on, every page except the sign-in and not-found pages needs a signed-in user: start the emulators and `run seed`, and sign in first as in check 9.

1. Open `http://localhost:5173/api/health`: the API's 200 JSON `{"status":"ok","uptimeSeconds":...}` comes through the proxy.
2. Open `http://localhost:5173/settings`: "Setări", a "Starea sistemului" block with "API-ul funcționează" and "Pornit de ... s"; no horizontal scroll at 360 px.
3. Stop the API and reload: "API-ul nu răspunde" (the proxy answers 502 with a plain-text body). Start the API again and reload: the page recovers.
4. With empty browser storage, RO is pressed. Click EN: the texts switch to English without a reload and `<html lang="en">`. Reload: still English. Click RO: back to Romanian.
5. In DevTools → Application → Local Storage, set `household-cleaning.locale` to `fr` and reload: the page starts in Romanian.
6. At 360, 768 and 1440 px there is no horizontal scroll and the language buttons are 44 px high; Tab reaches RO, then EN, and Enter switches the language.
7. Open `http://localhost:5173/rooms` at 1280 px: a sidebar with four links (icon and label), no bottom bar, only "Camere" bold with `aria-current="page"`. At 360 px: a top bar with RO and EN, a bottom bar with four links at least 44 px high and no sidebar. The layout changes between 959 px and 960 px.
8. Open `http://localhost:5173/nope`: a not-found message and a link to Today inside the shell (without the navigation when signed out); the link opens `/`.
9. Sign-in, with the emulators running, `npm --prefix api run seed` done and `web/.env.local` from the example: signed out, `/rooms` redirects to `/sign-in?redirect=/rooms` ("Autentificare", no navigation). Close the popup: after a few seconds "Fereastra Google s-a închis sau a fost blocată…" appears and the page stays. Sign in again: "Add new account", `demo-apartment-1@example.com` and the member's name: the app opens `/rooms`, the navigation shows the name, and every `/api/*` request in DevTools → Network carries `Authorization: Bearer …`; a reload stays on `/rooms`. Press "Ieșire": `/sign-in`, and `/rooms` redirects there again. `/sign-in?redirect=//evil.example` lands on Today after signing in. With the API stopped, sign-in shows "Autentificarea nu a reușit. Încearcă din nou." and the user stays signed out. At 360 px the top bar fits the name, the sign-out button and RO/EN.
10. Rooms, signed in as `demo-apartment-1`: `/rooms` shows 7 room cards with their counts; a card opens the room with its appliances and chore rows with badges, in Romanian and English; `/rooms/x` shows "Camera nu a fost găsită" with a link back; with the API stopped both pages show a translated error.
11. Production build: with the emulator host in `web/.env.local`, run `npm --prefix web run build`, then `npm --prefix web run preview`, open `http://localhost:4173/sign-in` and press the Google button: the popup goes to `https://demo-household-cleaning.firebaseapp.com/__/auth/handler…` (and fails: there is no such project), never to `127.0.0.1:9099`. `127.0.0.1:9099` may still appear in `web/dist` (an inlined public `VITE_*` value); that is expected.
12. Onboarding, with the emulators running and `run seed:catalog` and `run seed` done: sign in with a new account ("Add new account", any e-mail): every protected page (`/`, `/rooms`, `/settings`) leads to `/onboarding`, which lists "Garsonieră 4 camere", "Apartament cu 2–3 camere 7 camere" and "Casă 11 camere", without a back link. Tab to "Casă" and press Enter: the name field shows "Casă". A name of spaces or of 61 characters shows "Numele trebuie să aibă între 1 și 60 de caractere." and sends nothing. Put the name back and press "Creează locuința": Rooms lists 11 rooms, and the POST body in DevTools has `templateId: "house"`, `locale: "ro"` and the browser's time zone; a reload keeps that household. Settings → "Locuință nouă" opens onboarding with "Înapoi la Camere". Stop the API and reload `/rooms`: the profile error and "Încearcă din nou" show and the path stays; start the API and press the button: the page shows. At 360 px there is no horizontal scroll and the cards and buttons are at least 44 px high.
13. Rooms, signed in with a household: on `/rooms` press "Adaugă o cameră": nothing is focused and Tab reaches "Tipul camerei" first; Save stays disabled until a type is picked. Pick "Baie": the name shows "Baie". A name of spaces or of 61 characters shows "Numele trebuie să aibă între 1 și 60 de caractere." and sends nothing. Save "  Baie mică  ": `POST .../rooms` `{"type":"bathroom","name":"Baie mică","locale":"ro"}` answers 201 and the new room's page lists its default chores. Press "Redenumește": the name is focused; save "Terasă": the title changes at once. Press "Șterge": "Ștergi Terasă?", Cancel focused, the button reads "Șterge camera și N treburi"; confirm: `DELETE …?cascade=true`, then `/rooms` without the room and with no dark overlay left. For a room shown with 0 chores, open Delete, add a chore through the API, then confirm: 409, the dialog stays open with "Șterge camera și 1 treabă"; confirm again to delete. In English at 360 px both dialogs fit without horizontal scroll and the buttons are 44 px high.
14. Appliances, signed in as `demo-apartment-1` after `run seed`: open `/rooms/balcony` (no appliances): "Niciun aparat în această cameră." and an enabled "Adaugă aparat". Press it: the dialog lists the 15 translated types and Save stays disabled until one is picked. Pick "Frigider": the name shows "Frigider"; a name of spaces or of 61 characters shows "Numele trebuie să aibă între 1 și 60 de caractere." and sends nothing. Save "  Frigider balcon  ": `POST .../rooms/balcony/appliances` `{"type":"fridge","name":"Frigider balcon","locale":"ro"}` answers 201, the dialog closes, the chip "Frigider balcon" shows and the 2 fridge chores are listed; "Adaugă aparat" now offers 14 types. Focus the chip, press Enter, ArrowDown and Enter: the menu's only item is "Redenumește", and the dialog opens with the name prefilled and focused; save "Frigider mic": `PATCH .../appliances/fridge` answers 200 and the chip reads "Frigider mic" at once. Add the mattress through the API while the add dialog is open on "Saltea", then save: 409 and "Aparatul nu a putut fi salvat. Încearcă din nou mai târziu." in the dialog, the chips unchanged. In English at 360 px the dialogs fit, the buttons are 44 px high and the chips wrap without horizontal scroll.
15. Chores, signed in as `demo-apartment-1` after `run seed`: on `/rooms/balcony` press "Adaugă o treabă": the dialog shows every 7 days, 15 minutes and the shared pool. An empty title, 0 days and 241 minutes show three messages ("Treaba trebuie să aibă între 1 și 80 de caractere." first) and send nothing. Save "  Udă florile  ", 3 days, 10 minutes, a member: one `POST .../chores` with `title` (trimmed), `roomId`, `recurrence`, `minutes`, `assignee`, `effort` 2, `importance` 2, `notify` "digest" and `applianceType` null answers 201, the row shows first with "Azi", and the Balcony card on `/rooms` counts one chore more. Its Edit button opens the dialog prefilled; change the minutes to 20: `PATCH` `{"minutes":20}` and the row shows 20 min; Save without a change sends nothing. Edit the fixed chore "Șterge balustrada": the repeat reads "În zile fixe" with no toggle, and a title change sends a PATCH without `recurrence`. The rows read "La fiecare N zile", "O singură dată" or "În zile fixe" (in English "Every N days", "One-off", "On fixed days").
16. Chore "More options", signed in as `demo-apartment-1` after `run seed`: on `/rooms/kitchen` press "Adaugă o treabă": "Mai multe opțiuni" is collapsed; open it: "Mediu", "Normală", "Rezumat zilnic" and "Niciunul" are selected and the appliance list shows the kitchen's appliances by name. Pick the dishwasher, title "Filtru", Save without a due day: the POST has the nine fields with `applianceType` "dishwasher" and no `dueOn`, and the dishwasher's Delete confirmation counts one chore more. A due day before today shows "Alege o zi de azi până peste cel mult 2 ani." next to the field, opens the section and sends nothing. Edit an overdue chore and change only the title: the hint names its current due day and the PATCH has only `title`. Edit again: the section is collapsed; choose "Mare": `PATCH` `{"importance":3}`. Pick today's date on an overdue chore: `PATCH` `{"dueOn":"<today>"}` and the badge reads "Azi"; appliance "Niciunul" sends `applianceType` null.
17. Today, signed in as `demo-apartment-1` after `run seed`: `/` shows "Mai ai 30 din 30 min · 0 min făcute", rows with title, badge, room · min and "Gata", and "Dacă mai ai timp (N)", whose rows appear only after it is opened. Press "Gata" on a row: one `POST .../completions` `{"status":"done"}`, the row leaves, a new plan GET follows, the summary drops by its minutes and a snackbar "<title>: gata" offers "Anulează"; press it: a `DELETE` to the returned completion ID, and the row and summary come back. A double click on "Gata" sends one POST. Complete a chore for `demo-apartment-2` through the API, then press its "Gata": "Treaba a fost deja făcută azi." and the row goes. The snackbar closes after about 8 s, stays open while hovered, and restarts on a second "Gata". With the API stopped, reload: "Planul de azi nu a putut fi încărcat." and "Încearcă din nou"; start the API and press it: the plan shows. In English at 360 px there is no horizontal scroll and Done, Undo and Try again are 44 px high (a long title may put Done or ⋮ on its own line, KI-today-ui-1).
18. Today's other states, signed in as `demo-apartment-1` after `run seed`: on `/` open a row's ⋮: "Făcută parțial", "Sari peste", "Amână…", "Am făcut-o ieri". "Sari peste": one POST `{"status":"skipped"}`, the row leaves, a plan GET follows and the snackbar reads "<title>: sărită"; "Anulează" DELETEs the returned ID and the row comes back. "Făcută parțial" sends `{"status":"partial"}` without minutes. "Amână…" → "Peste 3 zile": `{"status":"postponed","until":"<today + 3>"}` and "<title>: amânată pe <day>"; a day after +30, today or an empty field shows "Alege o zi între mâine și peste 30 de zile." and sends nothing; "Renunță" sends nothing. "Am făcut-o ieri": `{"status":"done","on":"<yesterday>"}`; Undo DELETEs `…--<yesterday>`. Record a chore for yesterday through the API first, then "Am făcut-o ieri" on it: "Pentru treaba asta s-a notat deja ceva ieri." and the plan reloads. In English every new label, preset and message is English.

#### API

Start the API with `npm --prefix api run dev`, then, from Git Bash (in PowerShell, write `curl.exe`):

```bash
# 200 {"status":"ok","uptimeSeconds":...} with X-Content-Type-Options: nosniff; the API terminal shows one line such as "GET /api/health 200 2.232 ms - 33"
curl -i http://localhost:3000/api/health
# 404 {"error":"Route GET /api/missing does not exist"}
curl -i http://localhost:3000/api/missing
# 400 {"error":"Request body is not valid JSON"}
curl -i -X POST -H "Content-Type: application/json" -d "{bad" http://localhost:3000/api/health
# 413 {"error":"Request body is larger than 100 kB"}
node -e "process.stdout.write(JSON.stringify({ x: 'x'.repeat(101 * 1024) }))" | curl -i -X POST -H "Content-Type: application/json" --data-binary @- http://localhost:3000/api/health
```

- Readiness, with `npm --prefix api run emulators` running and `api/.env` from the example:

  ```bash
  # 200 {"status":"ready"} with the security headers
  curl -i http://localhost:3000/api/health/ready
  ```

  Stop the emulators and call it again: 503 `{"error":"Database unavailable"}` after about 3 s, the cause only in the API terminal; `GET /api/health` still answers 200. Start the emulators again without restarting the API: `/ready` answers 200 again (the first call may still answer 503, KI-firestore-connection-1). Against a real project, set `FIREBASE_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS`, remove `FIRESTORE_EMULATOR_HOST`, and run the same curl.
- Catalog, with the emulators running and `npm --prefix api run seed:catalog` done (run it twice: the same counts, `9 room types, 15 appliances, 10 actions, 54 chores, 3 templates`):

  ```bash
  # 200 with 3 templates, each { id, roomTypes }, no chores
  curl -i http://localhost:3000/api/catalog/templates
  # 200 with the whole tree: rooms, appliances and chores
  curl -i http://localhost:3000/api/catalog/templates/studio
  # 404 {"error":"Template not found"}
  curl -i http://localhost:3000/api/catalog/templates/nope
  ```
- Demo data, with the emulators running and `api/.env` from the example: `npm --prefix api run seed` prints `demo-apartment: 7 rooms, 56 chores, N completions, 3 members` and `demo-studio: 4 rooms, 32 chores, N completions, 1 members` (N depends on the day; "1 members" is KI-auth-api-2) and exits 0; a second run prints the same counts, and the Emulator UI's Authentication tab lists the 4 demo users once each. With `FIRESTORE_EMULATOR_HOST` or `FIREBASE_AUTH_EMULATOR_HOST` removed from `api/.env`, it prints the DATA-7 error and exits 1. Stop the emulators with Ctrl+C and start them again: the Emulator UI (`http://127.0.0.1:4000`) still shows both households and the `catalog*` collections; `git status` does not list `emulator-data/`.
- Households, with the emulators running (the API reads the emulators when `api/.env` points to them) and `npm --prefix api run seed` done:

  ```bash
  TOKEN=$(npm --prefix api run --silent token -- demo-apartment-1)   # a member of demo-apartment
  OTHER=$(npm --prefix api run --silent token -- demo-studio-1)      # not a member of demo-apartment
  AUTH="Authorization: Bearer $TOKEN"
  # 200 with id, name "Apartament demo", timezone Europe/Bucharest, ownerId, 3 members; no memberIds
  curl -i -H "$AUTH" http://localhost:3000/api/households/demo-apartment
  # 200, rooms by name with appliances and choreCount
  curl -i -H "$AUTH" http://localhost:3000/api/households/demo-apartment/rooms
  # 200, chores by nextDueAt (never-due last); only today's, by the household's time zone
  curl -i -H "$AUTH" "http://localhost:3000/api/households/demo-apartment/chores?due=today"
  # 400 with fields.due
  curl -i -H "$AUTH" "http://localhost:3000/api/households/demo-apartment/chores?due=soon"
  # 404 {"error":"Household not found"}
  curl -i -H "$AUTH" http://localhost:3000/api/households/nope
  # 401 {"error":"Authentication required"}, also for /nope
  curl -i http://localhost:3000/api/households/demo-apartment
  # 403 {"error":"Not a member of this household"}
  curl -i -H "Authorization: Bearer $OTHER" http://localhost:3000/api/households/demo-apartment
  ```

  Create and edit, with `TOKEN` and `AUTH` from above (`demo-apartment-1` has a profile and owns `demo-apartment`; a user without a profile gets 409 until `PUT /api/me`):

  ```bash
  # 201 with Location: /api/households/<id>, name "Casa", the caller as owner; GET .../rooms lists 11 rooms (Kitchen, bedroom-2, ...), GET .../chores 85 chores
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"name":"  Casa  ","timezone":"Europe/Bucharest","templateId":"house","locale":"en"}' http://localhost:3000/api/households
  # 400 {"error":"Invalid household","fields":{"timezone":...,"templateId":...}}; nothing written
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"name":"Casa","timezone":"Mars/Base","templateId":"castle"}' http://localhost:3000/api/households
  # 200, the owner renames demo-apartment (run seed restores it); a time zone change keeps the chores' due days
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"name":"Apartament nou"}' http://localhost:3000/api/households/demo-apartment
  # 403 {"error":"Only the household owner can do this"} for demo-apartment-2, a member who is not the owner
  curl -i -X PATCH -H "Authorization: Bearer $(npm --prefix api run --silent token -- demo-apartment-2)" -H "Content-Type: application/json" -d '{"name":"X"}' http://localhost:3000/api/households/demo-apartment
  ```

  Rooms, with `AUTH` from above (any member may write; `run seed` restores `demo-apartment`):

  ```bash
  H=http://localhost:3000/api/households/demo-apartment
  # 201 with Location: .../rooms/<id>, name "Office", appliances [], choreCount 3; GET "$H/chores?roomId=<id>" lists its 3 chores in English
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"type":"office","locale":"en"}' $H/rooms
  # 400 {"error":"Invalid room","fields":{"type":...,"name":...}}; nothing written
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"type":"garage","name":""}' $H/rooms
  # 200, the room renamed; every chore of the room shows the new name, completions keep the old one
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"name":"Birou"}' $H/rooms/<id>
  # 409 while the room has chores; with ?cascade=true 204, the room and its chores are gone
  curl -i -X DELETE -H "$AUTH" $H/rooms/<id>
  curl -i -X DELETE -H "$AUTH" "$H/rooms/<id>?cascade=true"
  ```

  Appliances, with `AUTH` and `H` from above (any member may write; `run seed` restores `demo-apartment`):

  ```bash
  # 201 with Location: .../rooms/balcony/appliances/fridge, the room with { type: "fridge", name: "Fridge" } and choreCount 4; GET "$H/chores?roomId=balcony" lists the 2 balcony--fridge-* chores
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"type":"fridge","locale":"en"}' $H/rooms/balcony/appliances
  # 409 {"error":"The room already has this appliance"}; nothing written
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"type":"fridge"}' $H/rooms/balcony/appliances
  # 200, the trimmed name in the room and in both fridge chores of the balcony
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"name":"  Mini fridge  "}' $H/rooms/balcony/appliances/fridge
  # 409 while the fridge has chores; with ?cascade=true 204, the fridge and its chores are gone, choreCount 2
  curl -i -X DELETE -H "$AUTH" $H/rooms/balcony/appliances/fridge
  curl -i -X DELETE -H "$AUTH" "$H/rooms/balcony/appliances/fridge?cascade=true"
  ```

  Chores, with `AUTH` and `H` from above (any member may write; `run seed` restores `demo-apartment`):

  ```bash
  # 201 with Location: .../chores/<id>, the defaults (minutes 15, effort 2, importance 2, notify "digest", assignee null), lastDoneAt null, due "today"; the balcony's choreCount + 1
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"title":"Udat plantele","roomId":"balcony","recurrence":{"type":"elastic","everyDays":7}}' $H/chores
  # 201, a one-off fridge chore with room and appliance copies, due on dueOn (a day within 2 years), due "upcoming"
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"title":"Dezghețat","roomId":"kitchen","applianceType":"fridge","recurrence":{"type":"once"},"dueOn":"<YYYY-MM-DD>"}' $H/chores
  # 400 {"error":"Invalid chore","fields":{"title":...,"minutes":...,"roomId":...,"recurrence":...}}; nothing written
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"title":"","minutes":0}' $H/chores
  # 201, every 2 weeks on Monday: recurrence.since and nextDueAt are the first Monday on or after dueOn (a day within 2 years)
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"title":"Schimbat lenjeria","roomId":"balcony","recurrence":{"type":"fixed","rule":"FREQ=WEEKLY;INTERVAL=2;BYDAY=MO"},"dueOn":"<YYYY-MM-DD>"}' $H/chores
  # 400 with fields.recurrence (COUNT is not allowed); FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30 answers 400 "The rule has no day in the next 730 days"
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"title":"X","roomId":"balcony","recurrence":{"type":"fixed","rule":"FREQ=WEEKLY;COUNT=3"}}' $H/chores
  # 200, only minutes changes; {"nextDueAt":"2020-01-01","title":"Mop"} changes only the title; {} answers 400 with fields.body
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"minutes":30}' $H/chores/kitchen--stove-wipe
  # 200, a weekly-Monday rule with a Wednesday dueOn: recurrence.since and nextDueAt are the next Monday; a past dueOn answers 400
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"recurrence":{"type":"fixed","rule":"FREQ=WEEKLY;BYDAY=MO"},"dueOn":"<YYYY-MM-DD>"}' $H/chores/kitchen--stove-wipe
  # 200, the fridge chore moves to the bathroom with the same ID and appliance null; kitchen choreCount - 1, bathroom + 1; "roomId":"nope" answers 400 fields.roomId
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"roomId":"bathroom"}' $H/chores/kitchen--fridge-wipe-shelves
  # 204, then 404 {"error":"Chore not found"}; the chore's completions stay, the kitchen's choreCount - 1
  curl -i -X DELETE -H "$AUTH" $H/chores/kitchen--stove-wipe
  curl -i -X DELETE -H "$AUTH" $H/chores/kitchen--stove-wipe
  ```

  Completions, with `AUTH` and `H` from above (any member; `run seed` restores `demo-apartment`, and the month's minutes are in `stats/<YYYY-MM>` in the Emulator UI):

  ```bash
  C=$H/chores/balcony--balcony-mop-floor/completions
  # 201 with Location: .../completions/balcony--balcony-mop-floor--<today>, by demo-apartment-1, no previous; the chore's lastDoneAt = doneAt, nextDueAt 30 days later, due "upcoming"
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"status":"done"}' $C
  # 409 {"error":"The chore already has a completion on that day"}; nothing changed
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"status":"partial"}' $C
  # 201, minutes 0, nextDueAt local midnight of until (a day from tomorrow to 30 days ahead); lastDoneAt unchanged
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"status":"postponed","until":"<YYYY-MM-DD>"}' $H/chores/kitchen--fridge-wipe-shelves/completions
  # 400 {"error":"Invalid completion","fields":{"status":...,"on":...}}; nothing written
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"status":"nope","on":"5.12.2026"}' $C
  # undo the done above: 204, no body; the completion is gone, the chore's lastDoneAt and nextDueAt and the month's minutes are back; a second call answers 404 {"error":"Completion not found"}
  curl -i -X DELETE -H "$AUTH" $C/balcony--balcony-mop-floor--<today>
  curl -i -X DELETE -H "$AUTH" $C/balcony--balcony-mop-floor--<today>
  ```

  A whole room, on a freshly seeded `demo-apartment`:

  ```bash
  R=$H/rooms/kitchen/completions
  B='{"chores":[{"id":"kitchen--stove-wipe","status":"done"},{"id":"kitchen--kitchen-wipe-counters","status":"done"},{"id":"kitchen--kitchen-mop-floor","status":"skipped"}],"minutes":25}'
  # 201, no Location; minutes 13 / 12 / 0, the skipped chore's lastDoneAt kept and nextDueAt 7 days ahead; skipped: []
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d "$B" $R
  # 200, empty completions and chores; all three in skipped
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d "$B" $R
  # 400 fields.chores "Not chores of this room: ..." for a chore of another room; nothing written
  curl -i -X POST -H "$AUTH" -H "Content-Type: application/json" -d '{"chores":[{"id":"bathroom--bathroom-mop-floor","status":"done"}]}' $R
  ```

  Time budget and today's plan, with `AUTH` and `H` from above (`demo-apartment-1` has a profile and no `timeBudget` after `run seed`):

  ```bash
  # 200 { day: <today, Europe/Bucharest>, budget: 30, used, left, chores, later }; entries have due and priority, chores fit in left
  curl -i -H "$AUTH" $H/plan/today
  # 200, the profile with timeBudget (role dropped); GET /api/me returns the same
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"timeBudget":{"mon":20,"tue":20,"wed":20,"thu":20,"fri":20,"sat":90,"sun":45},"role":"owner"}' http://localhost:3000/api/me
  # 200, budget is today's weekday value (45 on a Sunday)
  curl -i -H "$AUTH" $H/plan/today
  # 400 {"error":"Invalid profile","fields":{"timeBudget":...}}; {} answers 400 with fields.body; nothing written
  curl -i -X PATCH -H "$AUTH" -H "Content-Type: application/json" -d '{"timeBudget":{"mon":700}}' http://localhost:3000/api/me
  ```

  Complete a chore of `chores` (as above), then read the plan again: `used` grows by its minutes, `left` shrinks and the chore is gone.

  `run token` exits 1 for an unknown uid (`User <uid> does not exist in the Auth emulator`), without `FIREBASE_AUTH_EMULATOR_HOST` and with a project ID that does not start with `demo-`.
- Profile: create a new emulator user in the Emulator UI's Authentication tab (for example uid `alice`, with a display name), then `TOKEN=$(npm --prefix api run --silent token -- alice)`:

  ```bash
  # 404 {"error":"Profile not found"}; no users/alice document is created
  curl -i -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/me
  # 201 with Location: /api/me and { id, displayName, email, locale: "ro", householdIds: [] }; a body is ignored
  curl -i -X PUT -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/me
  # 200, the same profile
  curl -i -X PUT -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/me
  curl -i -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/me
  # 401 without the header
  curl -i http://localhost:3000/api/me
  ```
- Security rules: with the emulators running, a read without a token, `curl -i "http://127.0.0.1:8080/v1/projects/demo-household-cleaning/databases/(default)/documents/households/x"`, answers 403 `PERMISSION_DENIED`.
- Invalid configuration: set `PORT=abc` in `api/.env` and run `npm --prefix api run dev`: it prints `PORT must be an integer from 1 to 65535, got "abc"`, without a stack trace, and exits with code 1. Set `PORT=3000` again afterwards.
- Graceful shutdown: in PowerShell, in `api/`, run `node --env-file=.env src/server.js` and press Ctrl+C: it prints `SIGINT received, shutting down`, and `$LASTEXITCODE` then prints `0`. Git Bash's terminal may end node without running the handler, so check the exit code from PowerShell. Under `npm --prefix api run dev` the shutdown is the same, but npm sets its own exit code and `cmd` may ask `Terminate batch job (Y/N)?`. Windows cannot send SIGTERM to the process, so only SIGINT can be checked there.

## Development workflow

Every change goes through the phases in `AGENTS.md`. The files of a task are in `work/<slug>/` while it is open and in `work/done/<slug>/` after it is finished.

With Claude Code, start `claude` in the repository folder and run one phase per session:

1. `/task-scoping` proposes the next item of `docs/ROADMAP.md`; answer its questions and confirm the scope.
2. `/clear`, then `/task-planning`; go on the same way with `/task-plan-critique`, `/task-development`, `/task-code-review`, `/task-testing`, `/task-gitops` and `/task-doc-updates`. Every phase ends with `Next: <phase>`.
3. Read the pull request, merge it with `gh pr merge --merge --delete-branch`, then run `git switch main` and `git pull`.

The skills live in `.agents/skills/`, copied unchanged from [agent-assisted-development-workflow](https://github.com/or-mihai-or-gheorghe/agent-assisted-development-workflow). `.claude/skills/` holds one pointer per skill for Claude Code, because symbolic links need extra rights on Windows. To update the skills, pull the template and copy its `.agents/` folder again.
