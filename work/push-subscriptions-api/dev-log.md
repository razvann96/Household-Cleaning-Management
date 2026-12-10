---
task: push-subscriptions-api
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: push-subscriptions-api

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Validation"

- Commit: `95fb272` feat(push): validate push subscription bodies against a push-service allow-list
- Changes: `api/src/validation/push.js`: new; `checkEndpoint` (plan snippet), `checkKeys`, `parseSubscriptionBody`, `subscriptionId`, `isSubscriptionId`; `api/test/push-validation.test.js`: new
- Decisions: key checks split into `isP256dh`/`isAuth`; "exactly the two keys" is `Object.keys(keys).length === 2` plus both checks passing; one fixed message per field (no input echoed); named constants for 65/16 bytes and `0x04`
- Tests: T11 (one table-driven test of accepted samples: FCM, Mozilla, Apple, WNS, with `expirationTime` dropped; one of rejections, one case per bypass class, also checks the message does not contain the endpoint); T12 (one table-driven test: padded, standard base64, 64-byte `p256dh`, first byte not `0x04`, 15-byte `auth`, missing `auth`, extra field, array)
- Review focus: `checkEndpoint` (`href === endpoint`, suffix list with leading dots); regex before `Buffer.from`
- Deviation from the plan: none (critique suggestion 3 applied: table-driven, one case per class)

## Increment 2: plan step "2. Store"

- Commit: `88a47aa` feat(push): save push subscriptions with a ten-device limit and report deletes
- Changes: `api/src/db/users.js`: `MAX_PUSH_SUBSCRIPTIONS`, `createdMillis` helper, `subscriptions(uid)` helper, `savePushSubscription` (plan snippet), `deletePushSubscription` now a transaction returning a boolean
- Decisions: the sort key is a module-level `createdMillis` and the eviction count a named `excess`, for readability; same logic as the plan
- Tests: T13 (existing `digest-run.test.js`, `digest.test.js`) pass unchanged with the new delete; T5/T8 in increment 4 exercise the save
- Review focus: eviction math (10 stored → 1 deleted + 1 added); known endpoint returns before eviction and keeps `createdAt`
- Deviation from the plan: none

## Increment 3: plan step "3. Routes"

- Commit: `4e68372` feat(push): add public key and push subscription routes
- Changes: `api/src/routes/push.js`: new; `createPushRouter({ publicKey })`, `createPushSubscriptionsRouter({ userStore })`
- Decisions: malformed and unknown IDs share one 404 body `{ error: "Push subscription not found" }` (critique suggestion 1), through a short-circuit `isSubscriptionId(id) && await …`
- Tests: none in this commit; the routes are reachable only once mounted, so their HTTP tests are in increment 4
- Review focus: no response carries the endpoint or keys; validation before the store call
- Deviation from the plan: HTTP tests moved to increment 4 (above); no impact

## Increment 4: plan step "4. Wiring"

- Commit: `f1dfbde` feat(push): mount the push routes with the VAPID public key
- Changes: `api/src/app.js`: `pushPublicKey = null` option, both routers mounted before `/api/me`, comment updated; `api/src/server.js`: passes `config.push?.publicKey ?? null`; `api/test/push-api.test.js`: new
- Decisions: the mount comment also notes that an unhandled method falls through to the me router, which authenticates again before its 404 (critique suggestion 2)
- Tests: T1 key 200; T2 no token 401; T3 unconfigured 503; T4 201 + `Location`, body exactly `{ id }`, stored doc with `createdAt` Timestamp, response text without the endpoint; T5 same endpoint → 200, one doc, new `auth`, `createdAt` unchanged; T6 `#` SSRF trick → 400 `fields.endpoint`, no echo, nothing stored; T7 extra key field → 400 `fields.keys`, nothing stored; T8 10 seeded + 1 → 10, oldest gone, new present; T9 own delete → 204; T10 other user's, unknown and `__x__` → same 404 body, owner's doc kept
- Review focus: mount order in `app.js`; the private key never reaches `createApp`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 230 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

Web app not touched: web build, tests and lint not run.

## Notes for testing

- Production code: 5 files, +225/−2 lines; no new dependency.
- The routes need a Bearer token (`npm --prefix api run token` with the emulators); the key route answers 503 unless `VAPID_*` are set in `api/.env`.
- A valid body: endpoint `https://fcm.googleapis.com/fcm/send/<anything>`, `p256dh` = base64url of `0x04` + 64 bytes, `auth` = base64url of 16 bytes (see `api/test/push-api.test.js`).
- Manual check from the plan (not run here): start the API with request logging, send one POST and one DELETE, and confirm the morgan lines show only `/api/me/push-subscriptions` and the hash ID, never the endpoint.
