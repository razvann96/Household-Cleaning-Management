# Tech debt

Open shortcuts and placeholders. Each item comes from the `tech-debt.md` of a task or from a finding its code review accepted as debt; placeholders carry the same ID in a `TODO(<id>)` comment.

| ID | Location | Description | Removed by | Status |
| --- | --- | --- | --- | --- |
| TD-api-foundation-F1 | `api/src/middleware/errors.js:22` | A 4xx error without a message (for example a thrown `{ status: 400 }`) answers `{}`, outside the error format (API-4). Not reachable today: no code throws such a value, and body-parser errors always have a message. Fix: fall back to a fixed message when `error.message` is missing or empty. | the first task that throws its own 4xx errors | open |
| TD-web-foundation-F1 | `web/src/api/http.js:15-16` | The comment says the dev proxy answers a stopped API "with a 500"; it answers `502 Bad Gateway` with `text/plain`. The behaviour is correct; only the comment is stale. Fix: say "an error status without a JSON body". | the next task that touches `http.js` (`auth-web-google` at the latest) | open |
| TD-read-api-1 | `api/src/routes/households.js:7` | The read routes are open: no `authenticate`, no `requireMember`; any caller can read any household. | `auth-api` | open |
| TD-read-api-F1 | `api/src/db/households.js:56` | `toChore` spreads all stored chore fields (`...data`), so a field added later to chore documents would be exposed unfiltered (API-9). Fix: an explicit pick when chores get internal fields. | the first task that adds an internal chore field | open |
| TD-web-layout-shell-1 | `web/src/views/PlaceholderView.vue` | One placeholder view serves Today and History with a "coming soon" state (Rooms replaced by `rooms-chores-views`) | `today-ui`, `history-infinite-scroll` (each replaces its route's component) | open |
| TD-web-layout-shell-2 | `web/src/views/SettingsView.vue` | Settings holds only the system status block | `member-settings-ui` | open |
| TD-rooms-chores-views-1 | `web/src/config.js:2` | The household ID comes from `VITE_DEMO_HOUSEHOLD_ID`, not from the signed-in user | `auth-web-google` and `onboarding-ui` | open |
| TD-rooms-chores-views-2 | `web/src/views/RoomView.vue:40` | No code ID. Appliance entries are read as a string or `{ type, name }`, because the stored shape is not fixed | `rooms-write-api` | open |
| TD-rooms-chores-views-3 | `web/src/components/ChoreRow.vue:15` | No code ID. Recurrence text only for `elastic`; other types show nothing | `chores-crud-ui` | open |
| TD-rooms-chores-views-F1 | `web/src/views/RoomView.vue:40` (`applianceLabel`) | An appliance with no `name` and no string or `type` gives an empty chip | `rooms-write-api` (with TD-rooms-chores-views-2) | open |
| TD-rooms-chores-views-F2 | `web/src/i18n/locales/rooms/ro.json` (`card.*`) | Romanian counts of 20 and more lack "de" ("20 aparate"): vue-i18n's default plural rule has no Romanian third form. Fix: a Romanian `pluralRules` entry | follow-up `romanian-plurals` | open |
| TD-seed-data-1 | `api/src/seed/households.js:31` | Demo member uids (`demo-apartment-1`…) have no Auth emulator user and no `users/{uid}` profile | `auth-api` | open |
| TD-seed-data-F1 | `api/src/seed/households.js:27` | `generateDemoHouseholds` is documented as pure but reseeds the shared module-level `fakerRO` instance; another caller of `fakerRO` in the same process would see its sequence reset (JS-8). Fix: a private `new Faker({ locale: [ro, en, base], seed })`, or call it "deterministic" | the next task that touches the seed | open |
| TD-seed-data-F2 | `api/src/dates.js:30` | `zoneOffset` builds a new `Intl.DateTimeFormat` on every call; one demo generation takes about 0.7 s, mostly there. Fix: cache one formatter per time zone (a `Map`) | `daily-plan-api` (when `startOfDay` runs on a request path) | open |
