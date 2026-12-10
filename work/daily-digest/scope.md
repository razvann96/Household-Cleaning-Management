---
task: daily-digest
artifact: scope
version: 2
status: confirmed        # draft | confirmed (only after the user confirms)
branch: daily-digest
roadmap_item: daily-digest
---

# Scope: Daily digest by web push (API)

## Goal

The API sends each member who has a stored push subscription one calm web push a day, at their digest time, listing what their daily plan holds. Storing subscriptions through the API (`push-subscriptions-api`), quiet hours (`digest-quiet-hours`) and the browser side (`daily-digest-ui`) are follow-ups.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R6 | The digest is due at the member's digest time in their current household's time zone | Given `digestTime` 08:00 (08:00 when unset) and household zone Europe/Bucharest, when a run happens at 07:59 local, nothing is sent; at 08:00 or later that day, one digest is sent. |
| R8 | At most one digest per member per day | Given a digest already sent for today (stored day key), when further runs happen that day, including after an API restart, then nothing more is sent. |
| R9 | The content is the member's daily plan, in their language | Given a plan with 3 chores of 25 minutes (chores with `notify: "never"` left out), then the push payload has a title such as "3 treburi azi · 25 min" (or English per profile `locale`) and the chore titles, and opens `/today`. |
| R10 | Nothing is sent on an empty or away day | Given an empty plan or the member away today, when the digest is due, then no push is sent and the day counts as handled. |
| R11 | Dead subscriptions are removed | Given the push service answers 404 or 410 for a subscription, then that subscription is deleted; other errors are logged and leave it. |
| R12 | Runs happen every minute in the API process, only when enabled | Given `DIGEST_SCHEDULER=on` and VAPID keys set, when the server starts, then a run happens each minute; unset (and in tests), no timer starts; keys missing with the flag on → a clear start-up error. |

## Out of scope

- Routes to get the VAPID key and to save or delete subscriptions, and the push-host allow-list (version 1 R1–R4, `push-subscriptions-api`).
- Quiet hours in the profile and in the due check (version 1 R5, R7, `digest-quiet-hours`).
- Browser side: permission prompt, `pushManager.subscribe`, service-worker `push` and `notificationclick` handlers, Settings switch and quiet-hours fields (`daily-digest-ui`).
- Email digest; per-chore "push when due" (`notify: "push"`); snooze from the notification; weekly summary (v2).
- Digests for households other than the current one (last of `householdIds`, D83).
- An HTTP trigger for an external cron (with `deploy`, if the host sleeps).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Web Push with VAPID, `web-push` 4.0.0 | standard, free, no extra account; works in the installed PWA on iOS | one new runtime dependency; keys to manage | chosen |
| Firebase Cloud Messaging (Admin SDK) | already a dependency | needs the Firebase messaging SDK and its own worker in the web app; ties push to FCM | rejected |
| Email (nodemailer + provider) | reaches non-PWA users | provider account and SMTP secret | rejected (user's choice) |
| In-process minute timer | works locally with no extra service | stops when the host sleeps | chosen; `deploy` may add an HTTP trigger |
| Protected HTTP endpoint for Cloud Scheduler | fits a sleeping host | nothing fires locally; a secret now | rejected for now |
| `node-webpush`, `web-push-neo` | fewer dependencies / ESM | smaller user base | rejected |

Sources:

- https://github.com/web-push-libs/web-push
- https://www.npmjs.com/package/web-push (4.0.0, checked with `npm view`)
- https://developer.chrome.com/blog/web-push-interop-wins
- https://web.dev/articles/push-notifications-faq
- https://vite-pwa-org.netlify.app/guide/inject-manifest (for `daily-digest-ui`)

## Constraints and assumptions

- New env variables: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` or URL), `DIGEST_SCHEDULER`; documented in `api/.env.example`, keys generated with `npx web-push generate-vapid-keys`, never committed.
- `digestTime` already exists in the profile (`member-settings-ui`, D112); the plan comes from the existing pure `buildPlan` (`api/src/plan.js`).
- A run after a missed minute (restart) still sends that day's digest later the same day (R6, R8).
- Tests use a fake sender and write subscriptions directly in the emulator; no real push service is called.
- Only subscriptions stored by the API reach the sender; the push-host allow-list that guards them (SSRF) comes with `push-subscriptions-api`, before anything can store one.

## Impact

- Code areas touched: `api/src/db/users.js` (last digest day, read and delete subscriptions), the Today plan loader shared with the plan route, new `api/src/digest/` (due check, content, run, sender), `api/src/config.js`, `api/src/server.js` (timer), `api/.env.example`, the API copy of the digest text (ro/en).
- Blast radius: medium — a new background loop and outbound HTTP; off unless `DIGEST_SCHEDULER=on`.
- Increment budget: fits after the split (about 250–280 lines, at most 10 files, 1 dependency `web-push`); version 1 was about 380–420 lines (critique round 1, C1).

## Split and placeholders

Version 2 (user's choice, 2026-12-10): this task keeps the digest run (R6, R8–R12, IDs kept from version 1); subscription routes (R1–R4) go to `push-subscriptions-api` and quiet hours (R5, R7) to `digest-quiet-hours`. Until `push-subscriptions-api`, nothing stores a subscription, so the digest sends nothing outside tests; the scheduler is off by default. The plan records both gaps as tech debt.

## Follow-ups

- push-subscriptions-api: VAPID public-key route, save (idempotent, at most 10 devices) and delete a subscription, push-host allow-list (version 1 R1–R4).
- digest-quiet-hours: `quietHours` in `PATCH /api/me` and the hold-back in the due check (version 1 R5, R7).
- daily-digest-ui: Settings switch, permission, subscribe/unsubscribe, quiet-hours fields, service-worker push and click handlers (vite-plugin-pwa `injectManifest` or `importScripts`).
- Roadmap order (user's choice, 2026-12-09, extended 2026-12-10): `daily-digest` → `push-subscriptions-api` → `digest-quiet-hours` → `daily-digest-ui` → `ui-ux-polish` → `deploy` last; task-doc-updates records it in `docs/ROADMAP.md`.

## Open questions

- None
