---
task: push-subscriptions-api
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Push subscriptions API

## Summary

Three authenticated routes: `GET /api/push/public-key` returns the VAPID public key (503 when push is not configured); `POST /api/me/push-subscriptions` validates a browser subscription against a push-host allow-list (SSRF) and strict key formats, then stores it under a SHA-256 ID in one transaction that updates a known endpoint and evicts the oldest of more than 10; `DELETE /api/me/push-subscriptions/:id` removes the caller's own subscription. The endpoint and keys never leave the API (SEC-10). This closes TD-daily-digest-3 on the API side.

## Context

- `api/src/app.js`: `createApp` mounts each router behind `requireAuth`; `/api/me` is mounted with the me router, so a more specific mount must come before it (otherwise `requireAuth` runs twice).
- `api/src/server.js`: passes only `firebaseProjectId` and `storageBucket`; `config.push` is `{ publicKey, privateKey, subject }` or `null` (`config.js`).
- `api/src/db/users.js`: `listPushTargets` reads `{ endpoint, keys }` from `users/{uid}/pushSubscriptions`; `deletePushSubscription(uid, id)` deletes blindly; its one caller (`digest/run.js:70`) ignores the result.
- `api/src/validation/households.js`: `collect(checks)` → `{ value }` or `{ fields }`, reused here.
- `api/node_modules/web-push/src/web-push-lib.js:269`: the sender parses the stored endpoint with WHATWG `new URL`, the same parser as the validator.
- `PushSubscription.toJSON()` (MDN) gives `{ endpoint, expirationTime, keys: { p256dh, auth } }`.
- `api/test/digest-run.test.js` uses project `demo-digest-run` and reads every subscription in it (TD-daily-digest-F1): the new tests stay out of that project.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/push.js` | create | pure `parseSubscriptionBody(body)`, `subscriptionId(endpoint)`, `isSubscriptionId(id)` |
| 2 | `api/src/routes/push.js` | create | `createPushRouter({ publicKey })` and `createPushSubscriptionsRouter({ userStore })` |
| 3 | `api/src/db/users.js` | modify | `savePushSubscription` (transaction, limit 10); `deletePushSubscription` returns whether it deleted |
| 4 | `api/src/app.js` | modify | `pushPublicKey` option; mount both routers |
| 5 | `api/src/server.js` | modify | pass `pushPublicKey: config.push?.publicKey ?? null` |
| 6 | `api/test/push-validation.test.js` | create | pure validator tests |
| 7 | `api/test/push-api.test.js` | create | HTTP tests on the emulators |

## Steps

### Step 1. Validation (`api/src/validation/push.js`)

Constants: `MAX_ENDPOINT_LENGTH = 2048`, `MAX_SUBSCRIPTIONS` stays in the store, `PUSH_HOSTS = ["fcm.googleapis.com"]` (exact), `PUSH_HOST_SUFFIXES = [".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"]` (leading dot, so `evilpush.apple.com` fails).

`parseSubscriptionBody(body)` reads `{ endpoint, keys } = body ?? {}` and returns `collect({ endpoint: checkEndpoint(endpoint), keys: checkKeys(keys) })`. Unknown top-level fields, such as `expirationTime` from `toJSON()`, are dropped (API-5); the `keys` object is strict (R5). Messages are fixed strings that never echo the input (R8, API-4). The returned value is rebuilt, never the input (SEC-9).

```javascript
// Parsed with WHATWG URL, as web-push does; href === endpoint rejects any form the parser would
// rewrite (an explicit :443, upper-case host, dot segments), so what is checked is what is sent and hashed.
function checkEndpoint(endpoint) {
  const error = "Give the https URL of a known push service";
  if (typeof endpoint !== "string" || endpoint.length > MAX_ENDPOINT_LENGTH) {
    return { error };
  }
  // URL.canParse, not URL.parse: engines allow Node 22.0, which lacks URL.parse.
  const url = URL.canParse(endpoint) ? new URL(endpoint) : null;
  const valid =
    url !== null &&
    url.href === endpoint &&
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    (PUSH_HOSTS.includes(url.hostname) ||
      PUSH_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix)));
  return valid ? { value: endpoint } : { error };
}
```

`checkKeys(keys)`: an object, not an array, with exactly the two own keys `p256dh` and `auth`; `p256dh` matches `/^[A-Za-z0-9_-]{87}$/` and `Buffer.from(p256dh, "base64url")` has length 65 and first byte `0x04`; `auth` matches `/^[A-Za-z0-9_-]{22}$/` and decodes to 16 bytes. The regex runs before decoding, because `Buffer.from` silently accepts padding, `+/` and junk. Value: `{ p256dh, auth }`.

`subscriptionId(endpoint)` → `createHash("sha256").update(endpoint).digest("base64url")` (`node:crypto`), 43 characters. `isSubscriptionId(id)` → `typeof id === "string" && /^[A-Za-z0-9_-]{43}$/.test(id)`, so a path value like `__x__` or `..` never reaches Firestore (it would throw: 500).

### Step 2. Store (`api/src/db/users.js`)

Add `const MAX_PUSH_SUBSCRIPTIONS = 10` and a `subscriptions(uid)` helper (`user(uid).collection("pushSubscriptions")`).

```javascript
// Read the target and the member's devices, then write, in one transaction (DATA-5): two saves
// cannot both pass the limit. A known endpoint keeps its createdAt; the oldest go first, and a
// document without createdAt counts as the oldest. Returns { created }.
async savePushSubscription(uid, id, { endpoint, keys }) {
  const ref = subscriptions(uid).doc(id);
  return getDb(projectId).runTransaction(async (tx) => {
    const [target, all] = await Promise.all([tx.get(ref), tx.get(subscriptions(uid))]);
    if (target.exists) {
      tx.update(ref, { keys });
      return { created: false };
    }
    const byAge = all.docs.toSorted(
      (a, b) => (a.get("createdAt")?.toMillis() ?? 0) - (b.get("createdAt")?.toMillis() ?? 0),
    );
    for (const doc of byAge.slice(0, Math.max(0, byAge.length - (MAX_PUSH_SUBSCRIPTIONS - 1)))) {
      tx.delete(doc.ref);
    }
    tx.set(ref, { endpoint, keys, createdAt: FieldValue.serverTimestamp() });
    return { created: true };
  });
},
```

Change `deletePushSubscription(uid, id)` into a transaction: `tx.get(ref)`; missing → `false`; else `tx.delete(ref)` and `true`. The comment says the digest ignores the result. Nothing returns the endpoint or the keys.

### Step 3. Routes (`api/src/routes/push.js`)

- `createPushRouter({ publicKey })`: `GET /public-key` → `publicKey === null` ? 503 `{ error: "Push not configured" }` : 200 `{ publicKey }`.
- `createPushSubscriptionsRouter({ userStore })`:
  - `POST /`: `parseSubscriptionBody(req.body)`; `fields` → 400 `{ error: "Invalid push subscription", fields }` before any read (API-5). Then `id = subscriptionId(value.endpoint)`, `{ created } = await userStore.savePushSubscription(req.user.uid, id, value)`; created → 201 with `Location: /api/me/push-subscriptions/<id>` (API-3), else 200; body `{ id }` only (R8, API-9).
  - `DELETE /:id`: `!isSubscriptionId(req.params.id)` → 404; `await userStore.deletePushSubscription(req.user.uid, id)` false → 404 `{ error: "Push subscription not found" }`; true → 204. The uid comes only from the token (SEC-2), so another user's ID is simply not found (R7).

No profile is required: the scope does not ask for one (see Risks).

### Step 4. Wiring (`app.js`, `server.js`)

`createApp` gets `pushPublicKey = null`. Mount, before the `/api/me` line:

```javascript
// Before /api/me, so the me router's requireAuth does not run a second time for these paths.
app.use("/api/me/push-subscriptions", requireAuth, createPushSubscriptionsRouter({ userStore }));
app.use("/api/push", requireAuth, createPushRouter({ publicKey: pushPublicKey }));
```

`requireAuth` runs before the 503, so without a token the key route answers 401 (R1). `server.js` passes `pushPublicKey: config.push?.publicKey ?? null`; the private key never reaches `createApp`. Morgan logs the URL only: the DELETE path holds the hash, never the endpoint (R8).

## Interfaces and data

| Method and path | Request | Responses |
| --- | --- | --- |
| `GET /api/push/public-key` | Bearer token | 200 `{ publicKey }`; 401; 503 `{ error: "Push not configured" }` |
| `POST /api/me/push-subscriptions` | `{ endpoint, keys: { p256dh, auth } }`, other top-level fields ignored | 201 `{ id }` + `Location`; 200 `{ id }` (known endpoint, keys updated); 400 `{ error, fields: { endpoint?, keys? } }`; 401 |
| `DELETE /api/me/push-subscriptions/:id` | Bearer token | 204; 404 (bad format, unknown, another user's); 401 |

Data: `users/{uid}/pushSubscriptions/{id}` gains `createdAt` (Timestamp, never returned); `id` = base64url SHA-256 of the endpoint. Reader `listPushTargets` unchanged. No new configuration, no new dependency (`node:crypto`, `URL`, `Buffer`).

## Tests

All HTTP tests in the emulator's default project (`PID`), uids prefixed `push-`, each test with its own user (TEST-4); the app is built with `pushPublicKey: "test-public-key"`, and a second app without one for the 503. A valid fixture: endpoint `https://fcm.googleapis.com/fcm/send/abc`, `p256dh` = base64url of `0x04` + 64 bytes, `auth` = base64url of 16 bytes.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `push-api.test.js` | `GET /api/push/public-key` with a token → 200 `{ publicKey: "test-public-key" }` | R1 | new |
| T2 | `push-api.test.js` | same without a token → 401 | R1 | new |
| T3 | `push-api.test.js` | app without a key → 503 `{ error: "Push not configured" }` | R1 | new |
| T4 | `push-api.test.js` | POST valid body plus `expirationTime: null` → 201, body exactly `{ id }` with `id` = SHA-256 base64url of the endpoint, `Location` set; the document holds endpoint, keys and a `createdAt` Timestamp; no response text contains the endpoint | R2, R8 | new |
| T5 | `push-api.test.js` | POST the same endpoint with a new `auth` → 200, same `{ id }`, one document, new keys, `createdAt` unchanged | R3 | new |
| T6 | `push-api.test.js` | POST `https://evil.example/#fcm.googleapis.com` → 400 with `fields.endpoint`, the error body does not contain the endpoint, nothing stored | R4, R8 | new |
| T7 | `push-api.test.js` | POST with an extra field in `keys` → 400 with `fields.keys`, nothing stored | R5 | new |
| T8 | `push-api.test.js` | 10 documents seeded with increasing `createdAt`; POST an 11th endpoint → 201, 10 documents, the oldest gone, the new one present | R6 | new |
| T9 | `push-api.test.js` | DELETE own subscription → 204, document gone | R7 | new |
| T10 | `push-api.test.js` | DELETE another user's ID → 404 and it still exists; an unknown well-formed ID → 404; `__x__` → 404 | R7 | new |
| T11 | `push-validation.test.js` | `checkEndpoint` via `parseSubscriptionBody` rejects: not a URL, `http:`, `:443`, `:8443`, user info, `?x=fcm.googleapis.com` on another host, lookalike `fcm.googleapis.com.evil.example`, `evilpush.apple.com`, 2049 characters; accepts FCM, Mozilla, Apple and WNS samples | R4 | new |
| T12 | `push-validation.test.js` | keys rejected: padded or standard base64, 64-byte `p256dh`, first byte not `0x04`, 15-byte `auth`, missing `auth`, `keys` an array | R5 | new |
| T13 | `digest-run.test.js`, `digest.test.js` | the digest still deletes a 404/410 subscription with the changed `deletePushSubscription` | — | existing |

Commands: `npm --prefix api test` (the whole API suite, emulators), then `npm --prefix api run lint`. The web app is not touched. Manual check (no test): run the API with `api/.env`, watch the morgan lines for one POST and one DELETE and confirm neither shows the endpoint.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | the browser side was already split out as `daily-digest-ui` (scope) | — |

## Size

- Production code: about 180 changed lines in 5 files (validation ~70, routes ~50, store ~40, app ~12, server ~2); new runtime dependencies: none
- Increment budget: fits

## Risks

- A real browser endpoint is not in canonical `href` form and is rejected: FCM, Mozilla, Apple and WNS samples from the sources are in T11; `daily-digest-ui` sends `subscription.toJSON().endpoint` unchanged.
- A member without a profile can store subscriptions: the digest skips them (`listPushTargets`), but they are read on every run (TD-daily-digest-2); at most 10 per signed-in Google account.
- Push hosts change: a new service needs a code change (accepted in the scope).
- `deletePushSubscription` now reads before deleting: one extra read per digest 404/410, rare.

## Changes since the previous version

Not applicable (version 1).
