---
task: push-subscriptions-api
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: push-subscriptions-api
roadmap_item: push-subscriptions-api
---

# Scope: Push subscriptions API

## Goal

A signed-in member's browser can fetch the VAPID public key and then save or remove its push subscription through the API, so the daily digest (`daily-digest`) can reach a real device. This closes TD-daily-digest-3 on the API side; the browser side is `daily-digest-ui`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Signed-in users get the VAPID public key | Given a valid ID token and VAPID keys configured, when `GET /api/push/public-key` is called, then 200 `{ publicKey }`; without a token, 401; without configured keys, 503 `{ error: "Push not configured" }`. |
| R2 | A member saves a push subscription for a device | Given a valid token and body `{ endpoint, keys: { p256dh, auth } }`, when `POST /api/me/push-subscriptions` is called, then it is stored at `users/{uid}/pushSubscriptions/{id}` with `createdAt`, `id` = SHA-256 of the endpoint (base64url), and the answer is 201 `{ id }`. |
| R3 | Saving the same endpoint again does not duplicate it | Given the endpoint is already stored for the caller, when it is saved again (keys may change), then the keys are updated, there is still one document, and the answer is 200 `{ id }` with the same `id`. |
| R4 | Only real push services are accepted (SSRF) | Given an endpoint that does not parse as a URL, is not `https`, has a port, user info, or a host outside the allow-list (`fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`), when it is saved, then 400 with `fields` and nothing is stored. |
| R5 | Keys are well-formed | Given `p256dh` that is not unpadded base64url of 65 bytes starting with 0x04, or `auth` that is not 16 bytes, or extra or missing fields, when it is saved, then 400 with `fields` and nothing is stored. |
| R6 | At most 10 devices per member | Given 10 stored subscriptions, when an 11th endpoint is saved, then the oldest (`createdAt`) is deleted in the same transaction and the member still has 10. |
| R7 | A member removes a subscription | Given a stored subscription, when its owner calls `DELETE /api/me/push-subscriptions/:id`, then 204 and it is gone; an unknown ID or another user's ID gives 404. |
| R8 | The endpoint stays secret | No response or log line contains the endpoint or the keys (SEC-10); only the `id` is returned. |

## Out of scope

- Browser side: permission prompt, `pushManager.subscribe`, sending the subscription, unsubscribe on sign-out, service-worker handlers (`daily-digest-ui`).
- Taking an endpoint away from another user on a shared device (user's choice: `daily-digest-ui` deletes the subscription on sign-out; recorded as a known issue).
- Quiet hours (`digest-quiet-hours`); a device list in the UI; subscriptions in the data export (the endpoint is a capability).
- Resolving the endpoint's host to block private IPs: the allow-list of fixed public hosts is enough here.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Document ID = SHA-256 of the endpoint | idempotent save with no query; the endpoint never appears in a URL or response | the client keeps the returned `id` (or saves again to get it) | chosen (user's choice) |
| Random ID, delete by endpoint in a body | client stores nothing | duplicate check needs a query; endpoint travels again | rejected |
| 11th device replaces the oldest | stale endpoints never lock a member out | a silent eviction | chosen (user's choice) |
| 11th device → 409 | explicit | no device list to free a slot | rejected |
| Host allow-list on the parsed URL (`new URL`) | blocks SSRF to internal or attacker hosts; immune to `#`/`?` tricks | a new push service needs a code change | chosen |
| Regex on the raw endpoint string | short | bypassable (ntfy CVE, `#` before the trusted host) | rejected |
| No key route when unconfigured → 404 | simpler | UI cannot tell "off" from a bug | rejected; 503 chosen (user's choice) |

Sources:

- https://www.w3.org/TR/push-api/
- https://developer.mozilla.org/en-US/docs/Web/API/PushSubscription/toJSON
- https://web.dev/articles/push-notifications-web-push-protocol
- https://www.vulncheck.com/advisories/ntfy-before-2.38.3-ssrf-via-web-push-endpoint-allow-list-bypass
- https://sources.debian.org/src/ntfy/2.11.0-3/server/server_webpush.go (allow-list of push hosts)
- https://bugzilla.mozilla.org/show_bug.cgi?id=1337348 (p256dh 65 bytes, auth 16 bytes)

## Constraints and assumptions

- No new dependency: hashing and base64url with `node:crypto` and `Buffer`; `web-push` 4.0.0 is already there.
- `createApp` receives the public key from `config.push` (`server.js`); the private key never reaches the routes.
- Stored shape stays `{ endpoint, keys: { p256dh, auth } }` read by `listPushTargets`, plus `createdAt`; browsers keep no access to it (default Firestore rules).
- Endpoint length at most 2048 characters; body limits follow the existing validation modules (API-5: validate before any read).
- Tests use the Firestore and Auth emulators; no push service is called.

## Impact

- Code areas touched: new `api/src/routes/push.js` (key and subscription routes), new `api/src/validation/push.js`, `api/src/db/users.js` (save with the 10-device limit, delete by owner), `api/src/app.js` and `api/src/server.js` (wiring, public key), tests.
- Blast radius: low to medium — new routes only; writes the collection the digest already reads; the allow-list is the security-relevant part.
- Increment budget: fits (about 150–200 lines, 5–6 files, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- digest-quiet-hours: unchanged, next in the roadmap.
- daily-digest-ui: must delete the subscription on sign-out (shared-device gap of this task).

## Open questions

- None
