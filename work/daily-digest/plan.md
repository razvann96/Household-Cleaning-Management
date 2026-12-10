---
task: daily-digest
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Daily digest by web push (API)

## Summary

The API stores members' push subscriptions (`/api/push/...`), and a minute timer, on only with `DIGEST_SCHEDULER=on`, sends each subscribed member one web push a day at their `digestTime` in their current household's zone, with that day's plan (chores with `notify: "never"` left out), in their language. Sending uses `web-push` 4.0.0 with VAPID keys from the environment. The Today plan's reads move from the route into one shared loader, so the digest and `GET .../plan/today` compute the same plan. **Split (allowed by the scope's Impact line):** quiet hours (R5, R7) go to the follow-up `digest-quiet-hours`, because the whole scope is about 380 lines; this task covers R1–R4, R6, R8–R12.

## Context

- `api/src/routes/households.js:87,519-565`: private `withDue` and the plan route's reads (chores, today's completions, profile, other assignees' away periods) before the pure `buildPlan` (`plan.js`).
- `api/src/db/users.js`: `toProfile` is an explicit pick (API-9); new stored fields stay out of it, so `GET /me` and `/me/export` are unchanged.
- `api/src/config.js`, `server.js`: frozen config, start-up errors printed without a stack; `app.js` builds the app without listening (API-7).
- `web-push` 4.0.0 (ESM, checked in the packed source): named exports `setVapidDetails` (validates subject, 65-byte public key and private key, throws), `sendNotification(subscription, payload, { TTL, urgency, timeout })` (default TTL four weeks), `WebPushError` with `statusCode`.
- `firestore.rules` deny every path but chores and completions, so `users/{uid}/pushSubscriptions` is server-only (SEC-11) with no rule change.
- `notify` values: `never`, `digest`, `push` (catalog, D98); a chore without `notify` counts as included.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/todayPlan.js` | create | `withDue` (moved) and `loadTodayPlan`, the plan's reads + `buildPlan`, shared by the route and the digest |
| 2 | `api/src/routes/households.js` | modify | import `withDue`; the plan route calls `loadTodayPlan` |
| 3 | `api/src/db/users.js` | modify | push subscriptions (save, delete, list targets) and `claimDigestDay` |
| 4 | `api/src/validation/push.js` | create | `parseSubscriptionBody`, `isPushHost`, `SUBSCRIPTION_ID` |
| 5 | `api/src/routes/push.js` | create | `GET /key`, `POST /subscriptions`, `DELETE /subscriptions/:subscriptionId` |
| 6 | `api/src/app.js` | modify | mount `/api/push` after `requireAuth`; new option `pushPublicKey` |
| 7 | `api/src/digest/digest.js` | create | pure: `localTime`, `isDigestDue`, `digestMessage` (ro/en copy) |
| 8 | `api/src/digest/run.js` | create | `runDigest`, `createPushSender`, `startDigestScheduler` |
| 9 | `api/src/config.js` | modify | `push` (VAPID trio or `null`), `digestScheduler` |
| 10 | `api/src/server.js` | modify | pass `pushPublicKey`; start/stop the scheduler |
| 11 | `api/package.json`, lock | modify | `web-push` 4.0.0 (exact), via `npm --prefix api install web-push@4.0.0 --save-exact` |
| 12 | `api/.env.example` | modify | the four variables, commented out, with the key generation command |

## Steps

### Step 1. Shared plan loader (`todayPlan.js`, `households.js`)

Move `withDue` unchanged and export it. `loadTodayPlan({ householdStore, userStore, householdId, timezone, uid, at, profile })` holds the route's body from `const day = dayKey(...)` to `buildPlan(...)` unchanged; when `profile` is `undefined` it reads `userStore.getProfile(uid)` inside the same `Promise.all` (the route's case), else it uses the given one (the digest's). The route becomes `res.json(await loadTodayPlan({ ..., at: now() }))`. Behavior unchanged: `plan-api` and `plan-away-api` tests must pass untouched (TEST-7).

### Step 2. Storage (`db/users.js`)

`users/{uid}/pushSubscriptions/{id}`: `{ endpoint, keys: { p256dh, auth }, createdAt }`, `id` = SHA-256 hex of the endpoint (`node:crypto`), so the same endpoint is one document (R2). `users/{uid}.lastDigestDay`: `"YYYY-MM-DD"`, the household-local day of the last handled digest. Neither is added to `toProfile` (API-9). `MAX_PUSH_SUBSCRIPTIONS = 10` per user.

- `savePushSubscription(uid, { endpoint, keys })` → `{ id, created }`, `null` without a profile, `{ full: true }` at the cap; one transaction (DATA-5):

```javascript
const id = createHash("sha256").update(endpoint).digest("hex");
return getDb(projectId).runTransaction(async (tx) => {
  const [profile, existing, all] = await Promise.all([
    tx.get(user(uid)),
    tx.get(subscriptions(uid).doc(id)),
    tx.get(subscriptions(uid).select().limit(MAX_PUSH_SUBSCRIPTIONS)),
  ]);
  if (!profile.exists) return null;
  if (!existing.exists && all.size >= MAX_PUSH_SUBSCRIPTIONS) return { full: true };
  // A known endpoint keeps its createdAt; its keys may have changed.
  tx.set(subscriptions(uid).doc(id), {
    endpoint, keys,
    createdAt: existing.exists ? existing.get("createdAt") : FieldValue.serverTimestamp(),
  });
  return { id, created: !existing.exists };
});
```

- `deletePushSubscription(uid, id)` → `true`, or `false` when missing (get, then delete).
- `listPushTargets()` → `[{ uid, profile, subscriptions: [{ id, endpoint, keys }] }]`: one `collectionGroup("pushSubscriptions").get()` (no filter, so no extra index), grouped by `doc.ref.parent.parent.id`, then one `getAll` of those users; `profile` = `toProfile(...)` plus `lastDigestDay`; users without a profile skipped. Only `runDigest` calls it.
- `claimDigestDay(uid, day)` → `true` when it wrote `lastDigestDay: day`, `false` when it was already `day` (transaction, DATA-5), so two runs or two instances cannot both send (R8).

### Step 3. Validation (`validation/push.js`)

`PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"]` (the scope's four services: Chrome/Edge via FCM, Firefox `updates.push.services.mozilla.com`, Safari `web.push.apple.com`, WNS `*.notify.windows.com`; development checks one real endpoint per browser it can, see Risks). `SUBSCRIPTION_ID = /^[0-9a-f]{64}$/`.

```javascript
// Exact host or a dot-prefixed suffix: "evilfcm.googleapis.com" and "fcm.googleapis.com.evil.net" fail (SEC-9).
export function isPushHost(endpoint) {
  let url;
  try { url = new URL(endpoint); } catch { return false; }
  return url.protocol === "https:" && url.port === "" &&
    url.username === "" && url.password === "" &&
    PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
}
```

`parseSubscriptionBody(body)` → `{ value: { endpoint, keys: { p256dh, auth } } }` (rebuilt, unknown fields dropped) or `{ fields }`: `endpoint` a string of at most 2048 characters passing `isPushHost`; `keys` a plain object; `p256dh` and `auth` strings matching `/^[A-Za-z0-9_-]+={0,2}$/` that decode (`Buffer.from(x, "base64url")`) to 65 and 16 bytes.

### Step 4. Routes (`routes/push.js`, `app.js`)

`createPushRouter({ userStore, publicKey })`, mounted as `app.use("/api/push", requireAuth, ...)`; uid only from `req.user` (SEC-2).

- `GET /key`: `200 { publicKey }`; `404 { error: "Push is not configured" }` when `publicKey` is `null`.
- `POST /subscriptions`: parse first (400 with `fields`, before any read, API-5); `null` → 404 "Profile not found"; `full` → 409 "Too many devices"; created → `201`, `Location: /api/push/subscriptions/<id>`, `{ id }`; known → `200 { id }`. Works without VAPID keys (storing is harmless).
- `DELETE /subscriptions/:subscriptionId`: an ID failing `SUBSCRIPTION_ID` → 404 before any read; `false` → 404; else 204. Another user's ID is looked up under the caller's own uid, so it is 404 (R4).

`createApp` gets `pushPublicKey = null`; `server.js` passes `config.push?.publicKey ?? null`.

### Step 5. Digest logic, pure (`digest/digest.js`)

- `localTime(at, timeZone)` → `"HH:MM"`: its own formatter cache per zone (`"en-GB"`, `hour`/`minute` `"2-digit"`, `hourCycle: "h23"`); not the `dates.js` cache, whose key is only locale and zone.
- `isDigestDue`:

```javascript
const DEFAULT_DIGEST_TIME = "08:00"; // as the Settings form shows when unset (memberPreferences.js)
// TODO(TD-daily-digest-1): quiet hours (R5, R7) come with digest-quiet-hours.
export function isDigestDue({ at, timezone, digestTime, lastDigestDay }) {
  const day = dayKey(at, timezone);
  const due =
    lastDigestDay !== day &&
    localTime(at, timezone) >= (digestTime ?? DEFAULT_DIGEST_TIME); // "HH:MM" compares as text
  return { due, day };
}
```

- `digestMessage(chores, locale)` → `null` for no chores, else `{ title, body, url: "/today", tag: "daily-digest" }`. Title: count and summed `minutes`: ro `"3 treburi azi · 25 min"` with `new Intl.PluralRules("ro")`: `one` "treabă", `few` "treburi", `other` "de treburi"; en `"1 chore today"` / `"3 chores today"`; locale other than `en` → ro. Body: the first 5 titles joined by `", "`, then `" +N"` for the rest (titles ≤ 80 characters, so the payload stays far below the ~4 KB push limit).

### Step 6. Run, sender, scheduler (`digest/run.js`)

`runDigest({ userStore, householdStore, send, now })`: `at = now()` once; `listPushTargets()`; for each target, sequentially, inside `try`/`catch` (one member's error is logged with the uid and never stops the others):

1. `householdId` = last of `profile.householdIds` (D83); none → skip. `getMemberHousehold`; missing or not a member → skip.
2. `isDigestDue(...)` with the household's `timezone`; not due → skip (no chore read).
3. `claimDigestDay(uid, day)`; `false` → skip. The claim comes before the send: a send that fails loses that day (see Risks).
4. `loadTodayPlan({ ..., profile, at })`; `chores = plan.chores.filter((c) => c.notify !== "never")` (after packing, so the plan is the one Today shows). An away day gives `chores: []`. `digestMessage(chores, profile.locale)`; `null` → done, the day counts as handled (R10).
5. For each subscription: `await send(subscription, message)`; on an error with `statusCode` 404 or 410 → `deletePushSubscription`; other errors → `console.error` with uid, subscription ID and `statusCode` only, never the endpoint, a capability URL (SEC-10).

`createPushSender({ publicKey, privateKey, subject })` calls `setVapidDetails(subject, publicKey, privateKey)` once (bad keys throw at start-up) and returns `(subscription, message) => sendNotification({ endpoint, keys }, JSON.stringify(message), { TTL: 6 * 3600, urgency: "low", timeout: 10_000 })`.

`startDigestScheduler(runOnce, { intervalMs = 60_000 } = {})` → `stop()`: `setInterval`; a tick while a run is in flight is skipped; a rejected run is caught and logged (an unhandled rejection would end the process).

### Step 7. Configuration and start-up (`config.js`, `server.js`, `.env.example`)

`loadConfig` adds `push`: the trimmed `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` as `{ publicKey, privateKey, subject }` when all three are set, `null` when none, else an error naming the three; and `digestScheduler`: `"on"` → `true`, unset, empty or `"off"` → `false`, anything else → error; `true` with `push === null` → `"DIGEST_SCHEDULER=on needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT"`.

`server.js`: when `config.digestScheduler`, build the sender inside the existing `try` (a key error exits 1 without a stack), the two stores, and `stop = startDigestScheduler(() => runDigest({ userStore, householdStore, send, now: () => new Date() }))`; log `Daily digest scheduler on`; the signal handler calls `stop?.()` before `server.close`. Tests import `app.js`, never `server.js`, so no timer starts in tests.

## Interfaces and data

| Method, path | Body | Responses |
| --- | --- | --- |
| `GET /api/push/key` | — | 200 `{ publicKey }`; 401; 404 not configured |
| `POST /api/push/subscriptions` | `{ endpoint, keys: { p256dh, auth } }` (the browser's `PushSubscription.toJSON()`) | 201 + `Location`, `{ id }`; 200 `{ id }` known endpoint; 400 `fields`; 401; 404 no profile; 409 at 10 |
| `DELETE /api/push/subscriptions/:subscriptionId` | — | 204; 401; 404 |

Push payload (for `daily-digest-ui`): JSON `{ title, body, url: "/today", tag: "daily-digest" }`.
Data: `users/{uid}/pushSubscriptions/{sha256(endpoint)}` `{ endpoint, keys, createdAt }`; `users/{uid}.lastDigestDay`. Neither is returned by `/me` or the export.
Config: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` or `https:`), `DIGEST_SCHEDULER` (`on`/`off`); keys from `npx --prefix api web-push generate-vapid-keys`, kept in `api/.env` only (SEC-6).
New runtime dependency: `web-push` 4.0.0.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/push-api.test.js` | `GET /api/push/key` with a token → 200 and the configured key; without → 401 | R1 | new |
| T2 | same | POST a valid subscription → 201, `Location`, one document; the same endpoint again → 200, the same `id`, still one document | R2 | new |
| T3 | same | endpoints `http://fcm.googleapis.com/x`, `https://fcm.googleapis.com.evil.example/x`, `https://example.com/x` → 400 `fields.endpoint`, nothing stored | R3 | new |
| T4 | same | 11th new endpoint → 409, 10 documents | R2 (data) | new |
| T5 | same | owner DELETE → 204, gone; another user's DELETE of that ID → 404, still stored | R4 | new |
| T6 | `api/test/digest.test.js` | Europe/Bucharest, `digestTime` 08:00: 05:59Z not due, 06:00Z due with day `2026-12-10`; unset time → 08:00; `lastDigestDay` = today → not due | R6, R8 | new |
| T7 | same | `digestMessage` of 3 chores (10+10+5 min): ro title `"3 treburi azi · 25 min"`, the titles in the body, `url "/today"`; `en` → `"3 chores today · 25 min"`; `[]` → `null` | R9, R10 | new |
| T8 | same | `startDigestScheduler` with `mock.timers`: a tick during a pending run does not call it again; a rejected run does not throw | R12 | new |
| T9 | `api/test/digest-run.test.js` | emulator, fake `send`: a due member with 3 chores (one `notify: "never"`) gets one message with 2 titles; a second `runDigest` the same day sends nothing; `lastDigestDay` stored | R6, R8, R9 | new |
| T10 | same | an away member (or an empty plan) → no send, `lastDigestDay` set; before the digest time → no send, no `lastDigestDay` | R10, R6 | new |
| T11 | same | `send` rejects with `statusCode` 410 for one subscription and 500 for another → the first deleted, the second kept | R11 | new |
| T12 | `api/test/config.test.js` | `DIGEST_SCHEDULER=on` without keys throws; with the three → `digestScheduler: true`, `push` set; unset → `false`, `push: null`; only one key set → throws | R12 | existing file, new tests |
| — | `plan-api`, `plan-away-api`, `me`, `me-export`, `app` tests | unchanged behavior after the move and the new mount | — | existing |

Isolation (TEST-4): `runDigest` reads every subscription of its project, so `digest-run.test.js` uses its own project ID `demo-digest-run` (as `catalog-empty.test.js` does) and needs no Auth user; each test creates its own members, households and subscriptions, asserts only on its own uids, and deletes its subscriptions at its end, so no later run sees them. `config.test.js` checks single fields only, so the new keys change no existing test.

Commands: `npm --prefix api ci` (after the dependency change), test and lint from `AGENTS.md`. Manual, with the emulators and `DIGEST_SCHEDULER=on` plus generated keys in `api/.env`: `npm --prefix api run dev` logs `Daily digest scheduler on` and keeps running; without the keys it exits 1 with the R12 message.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| TD-daily-digest-1: no quiet hours in `isDigestDue`, no `quietHours` in `PATCH /me` (`TODO` in `digest/digest.js`) | budget split agreed in the scope (R5, R7) | `digest-quiet-hours` |
| TD-daily-digest-2: every run reads all subscriptions, their profiles and households (reads per minute grow with subscribed users) | a due-time index (`nextDigestAt`) needs recomputing on every profile and zone change | `deploy` (or a follow-up if users grow) |
| TD-daily-digest-3: subscriptions are stored but nothing subscribes yet | browser half split by the scope | `daily-digest-ui` |

## Size

- Production code: about 335 changed lines in 10 code files: `todayPlan.js` ~50 (≈45 moved from the route), `households.js` ~5 added / ~45 removed, `db/users.js` ~65, `validation/push.js` ~32, `routes/push.js` ~40, `app.js` ~4, `digest/digest.js` ~45, `digest/run.js` ~60, `config.js` ~22, `server.js` ~14; plus 2 configuration files (`package.json` 1, `.env.example` ~8). New code ≈ 290 lines.
- New runtime dependencies: `web-push` 4.0.0 (the one allowed).
- Increment budget: about 10% over the ~300 lines when the ≈45 moved lines count; ≈290 new lines and 10 code files after the R5 + R7 split. If development passes ~350 changed lines, the subscription routes (R1–R4: `routes/push.js`, `validation/push.js`, the save/delete store methods, ≈130 lines) move to `daily-digest-ui`, and the digest is tested with subscriptions written by the test.

## Risks

- A send that fails after the claim loses that day's digest: accepted, at most one calm message a day; the error is logged.
- A digest time inside quiet hours that end the next morning would never fire: belongs to `digest-quiet-hours`, recorded there.
- A host that sleeps (free tiers) misses minutes: a later run the same day still sends (R6); a sleeping host is `deploy`'s concern.
- A browser whose push host is not on the list gets 400: `daily-digest-ui` tests real subscriptions; adding a host is a one-line change.
- Endpoints are capability URLs: never logged, never returned (only the hash ID).
- The unfiltered collection-group query is expected to need no composite index; the emulator does not enforce indexes, so `deploy` confirms it on the real project and adds one to `firestore.indexes.json` if asked.

## Changes since the previous version

—
