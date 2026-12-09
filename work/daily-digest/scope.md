---
task: daily-digest
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: daily-digest
roadmap_item: daily-digest
---

# Scope: Daily digest by web push (API)

## Goal

The API sends each member who registered a device one calm web push a day, at their digest time (outside their quiet hours), listing what their daily plan holds. The browser side (permission, subscribe, service-worker handler, Settings switch) is the follow-up `daily-digest-ui`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The API gives the VAPID public key to signed-in users | Given a valid ID token, when the client asks for the push key, then it gets the configured public key; without a token, 401. |
| R2 | A member saves a push subscription for one of their devices | Given a valid token and a body `{ endpoint, keys: { p256dh, auth } }`, when it is saved, then it is stored under the user and saving the same endpoint again does not duplicate it. |
| R3 | Only real push services are accepted | Given an endpoint that is not `https` or whose host is not on the push-service allow-list (FCM, Mozilla, Apple, Windows), when it is saved, then 400 and nothing is stored. |
| R4 | A member removes a subscription | Given a stored subscription, when its owner deletes it, then it is gone; another user cannot delete it (404). |
| R5 | A member sets quiet hours | Given `PATCH /api/me` with `quietHours: { from: "HH:MM", to: "HH:MM" }` (may cross midnight) or `null`, then the profile stores or clears it; an invalid time gives 400. |
| R6 | The digest is due at the member's digest time in their current household's time zone | Given `digestTime` 08:00 (08:00 when unset) and household zone Europe/Bucharest, when a run happens at 07:59 local, nothing is sent; at 08:00 or later that day, one digest is sent. |
| R7 | Quiet hours hold the digest back | Given quiet hours 22:00–09:00 and digest time 08:00, when runs happen at 08:00–08:59, nothing is sent; at 09:00 the digest is sent. |
| R8 | At most one digest per member per day | Given a digest already sent for today (stored day key), when further runs happen that day, including after an API restart, then nothing more is sent. |
| R9 | The content is the member's daily plan, in their language | Given a plan with 3 chores of 25 minutes (chores with `notify: "never"` left out), then the push payload has a title such as "3 treburi azi · 25 min" (or English per profile `locale`) and the chore titles, and opens `/today`. |
| R10 | Nothing is sent on an empty or away day | Given an empty plan or the member away today, when the digest is due, then no push is sent and the day counts as handled. |
| R11 | Dead subscriptions are removed | Given the push service answers 404 or 410 for a subscription, then that subscription is deleted; other errors are logged and leave it. |
| R12 | Runs happen every minute in the API process, only when enabled | Given `DIGEST_SCHEDULER=on` and VAPID keys set, when the server starts, then a run happens each minute; unset (and in tests), no timer starts; keys missing with the flag on → a clear start-up error. |

## Out of scope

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
- A run after a missed minute (restart) still sends that day's digest later the same day if it is not in quiet hours (R6, R8).
- Tests use a fake sender; no real push service is called.
- The push-host allow-list protects against the server POSTing to arbitrary URLs (SSRF).

## Impact

- Code areas touched: `api/src/db/users.js` (quiet hours, last digest day, subscriptions), the `/me` routes and validation, new `api/src/digest/` (content, run, sender), `api/src/server.js` (timer), `api/.env.example`, the API copy of the digest text (ro/en).
- Blast radius: medium — a new background loop and outbound HTTP; off unless `DIGEST_SCHEDULER=on`.
- Increment budget: tight (about 300 lines, 10 files, 1 dependency `web-push`); quiet hours were added by the user's choice. If the plan exceeds it, split R5 + R7 into `digest-quiet-hours`.

## Split and placeholders

This task is the API half of roadmap item `daily-digest`; the subscriptions it stores stay unused by the web app until `daily-digest-ui`. No placeholder in code is needed: the scheduler is off by default.

## Follow-ups

- daily-digest-ui: Settings switch, permission, subscribe/unsubscribe, quiet-hours fields, service-worker push and click handlers (vite-plugin-pwa `injectManifest` or `importScripts`).
- Roadmap order (user's choice, 2026-12-09): `daily-digest` → `daily-digest-ui` → `ui-ux-polish` → `deploy` last; task-doc-updates records it in `docs/ROADMAP.md`.

## Open questions

- None
