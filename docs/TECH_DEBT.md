# Tech debt

Open shortcuts and placeholders. Each item comes from the `tech-debt.md` of a task or from a finding its code review accepted as debt; placeholders carry the same ID in a `TODO(<id>)` comment.

| ID | Location | Description | Removed by | Status |
| --- | --- | --- | --- | --- |
| TD-api-foundation-F1 | `api/src/middleware/errors.js:22` | A 4xx error without a message (for example a thrown `{ status: 400 }`) answers `{}`, outside the error format (API-4). Not reachable today: no code throws such a value, and body-parser errors always have a message. Fix: fall back to a fixed message when `error.message` is missing or empty. | the first task that throws its own 4xx errors | open |
| TD-web-foundation-F1 | `web/src/api/http.js:15-16` | The comment says the dev proxy answers a stopped API "with a 500"; it answers `502 Bad Gateway` with `text/plain`. The behaviour is correct; only the comment is stale. Fix: say "an error status without a JSON body". | the next task that touches `http.js` (`auth-web-google` at the latest) | open |
| TD-read-api-1 | `api/src/routes/households.js:7` | The read routes are open: no `authenticate`, no `requireMember`; any caller can read any household. | `auth-api` | open |
| TD-read-api-F1 | `api/src/db/households.js:56` | `toChore` spreads all stored chore fields (`...data`), so a field added later to chore documents would be exposed unfiltered (API-9). Fix: an explicit pick when chores get internal fields. | the first task that adds an internal chore field | open |
| TD-web-layout-shell-1 | `web/src/views/PlaceholderView.vue` | One placeholder view serves Today, Rooms and History with a "coming soon" state | `today-ui`, `rooms-chores-views`, `history-infinite-scroll` (each replaces its route's component) | open |
| TD-web-layout-shell-2 | `web/src/views/SettingsView.vue` | Settings holds only the system status block | `member-settings-ui` | open |
