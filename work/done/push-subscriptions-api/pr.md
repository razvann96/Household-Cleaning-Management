---
task: push-subscriptions-api
artifact: pr
branch: push-subscriptions-api
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/45
---

# feat(push): store and remove push subscriptions through the API

## Summary

A signed-in member's browser can now fetch the VAPID public key and save or remove its push subscription through the API, so the daily digest can reach a real device. Endpoints are checked against an allow-list of push-service hosts (SSRF), keys must be well-formed, a member keeps at most 10 devices (the oldest is replaced), and the endpoint and keys never leave the API. This closes TD-daily-digest-3 on the API side; the browser side is `daily-digest-ui`.

## Changes

- `api/src/validation/push.js` (new, pure): `parseSubscriptionBody` checks the endpoint with WHATWG `URL` (`https`, no port or user info, `href === endpoint` so non-canonical forms fail, host `fcm.googleapis.com` or a subdomain of `push.services.mozilla.com`, `push.apple.com`, `notify.windows.com`, at most 2048 characters) and `keys` strictly (exactly `p256dh`, unpadded base64url of 65 bytes starting with `0x04`, and `auth`, 16 bytes); unknown top-level fields such as `expirationTime` are dropped; fixed error messages never echo the input. `subscriptionId` = base64url SHA-256 of the endpoint; `isSubscriptionId` keeps malformed path values away from Firestore.
- `api/src/db/users.js`: `savePushSubscription` reads and writes in one transaction: a known endpoint gets its new keys and keeps `createdAt`; a new one evicts the oldest so at most 10 remain. `deletePushSubscription` is now a transaction that reports whether it deleted (the digest ignores the result).
- `api/src/routes/push.js` (new): `GET /api/push/public-key` → 200 `{ publicKey }` or 503 `{ error: "Push not configured" }`; `POST /api/me/push-subscriptions` → 201 `{ id }` with `Location`, 200 `{ id }` for a known endpoint, 400 with `fields`; `DELETE /api/me/push-subscriptions/:id` → 204, or one 404 body for a malformed, unknown or another user's ID.
- `api/src/app.js`, `api/src/server.js`: both routers mounted behind `requireAuth` before `/api/me`; only the public key (`config.push?.publicKey`) reaches `createApp`.
- Tests: `api/test/push-validation.test.js`, `api/test/push-api.test.js` (new).
- Size: 5 production files, +225 / −2 lines; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
```

Manual checks (from the test report, with the emulators and a token from `npm --prefix api run token`):

- With `VAPID_*` set in `api/.env`, `GET /api/push/public-key` → 200 with the key; without them → 503; without a token → 401.
- POST a `toJSON()`-shaped FCM subscription → 201 `{ id }`; again with new keys → 200, same `id`, one document. Mozilla, Apple and WNS endpoints are accepted; 25 bad endpoints (internal hosts, ports, user info, lookalike hosts, `#`/`?` tricks, upper case, trailing dot, homographs) and 13 bad `keys` → 400, nothing stored, input not echoed.
- 10 devices plus an 11th → 10 left, oldest gone; 14 concurrent POSTs → exactly 10.
- DELETE own → 204; another user's, unknown or malformed ID → 404 with the same body.
- Request logs show only the path and the hash ID, never the endpoint or keys.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. Closes TD-daily-digest-3 on the API side (the browser side follows in `daily-digest-ui`).
- Known issue (low): on a shared device, an endpoint saved by one member stays theirs; another member who saves it gets a second document, so both receive that device's digests until `daily-digest-ui` deletes the subscription on sign-out.

## Follow-ups

- daily-digest-ui: Settings switch, permission, subscribe and save, delete the subscription on sign-out, service-worker push and click handlers.
- digest-quiet-hours: `quietHours` in `PATCH /api/me` and the hold-back in the due check.
