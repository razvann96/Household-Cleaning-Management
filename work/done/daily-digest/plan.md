---
task: daily-digest
artifact: plan
version: 3               # +1 for every revision
scope_version: 2
answers_critique_round: 2   # the critique round this version answers; 0 for the first version
---

# Plan: Daily digest by web push (API)

## Summary

A minute timer in the API process, on only with `DIGEST_SCHEDULER=on`, sends each member who has a stored push subscription one web push a day at their `digestTime` in their current household's zone, with that day's plan (chores with `notify: "never"` left out), in their language. Sending uses `web-push` 4.0.0 with VAPID keys from the environment. The Today plan's reads move from the route into one shared loader, so the digest and `GET .../plan/today` compute the same plan. Subscriptions are only read and deleted here; tests write them directly in the emulator. Routes that store them come with `push-subscriptions-api`, quiet hours with `digest-quiet-hours` (scope v2).

## Context

- `api/src/routes/households.js:87-96`: private `withDue`, used by six routes; `:519-565`: the plan route's reads (chores, today's completions, profile, other assignees' away periods) before the pure `buildPlan` (`plan.js`).
- `api/src/db/users.js`: `toProfile` is an explicit pick (API-9); `lastDigestDay` stays out of it, so `GET /me` and `/me/export` are unchanged. `householdStore.getMemberHousehold(id, uid)` → `{ household, isMember }` or `null`.
- `api/src/config.js`, `server.js`: frozen config, start-up errors printed without a stack; tests import `app.js`, never `server.js` (API-7).
- `web-push` 4.0.0 (ESM, checked in the packed source): named exports `setVapidDetails` (validates subject and keys, throws), `sendNotification(subscription, payload, { TTL, urgency, timeout })`, `WebPushError` with `statusCode` (and the endpoint, so never logged whole).
- `firestore.rules` deny every path but chores and completions, so `users/{uid}/pushSubscriptions` is server-only (SEC-11) with no rule change.
- `notify` values: `never`, `digest`, `push` (catalog, D98); a chore without `notify` counts as included.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/todayPlan.js` | create | `withDue` (moved, exported) and `loadTodayPlan`, the plan route's reads + `buildPlan` |
| 2 | `api/src/routes/households.js` | modify | import `withDue`; the plan route calls `loadTodayPlan`; unused imports removed |
| 3 | `api/src/db/users.js` | modify | `listPushTargets`, `deletePushSubscription`, `claimDigestDay` |
| 4 | `api/src/digest/digest.js` | create | pure: `localTime`, `isDigestDue`, `digestMessage` (ro/en copy) |
| 5 | `api/src/digest/run.js` | create | `runDigest`, `createPushSender`, `startDigestScheduler` |
| 6 | `api/src/config.js` | modify | `push` (VAPID trio or `null`), `digestScheduler` |
| 7 | `api/src/server.js` | modify | start the scheduler when enabled; stop it on shutdown |
| 8 | `api/package.json`, lock | modify | `web-push` 4.0.0 exact: `npm --prefix api install web-push@4.0.0 --save-exact` |
| 9 | `api/.env.example` | modify | the four variables, commented out, with the key generation command |

## Steps

### Step 1. Shared plan loader (`todayPlan.js`, `households.js`)

Move `withDue` unchanged (with its comment) and export it; `households.js` imports it for its other routes. `loadTodayPlan({ householdStore, userStore, householdId, timezone, uid, at })` holds the route's body from `const day = dayKey(at, timezone)` to `buildPlan(...)` unchanged, the profile read included, and returns the plan. The route becomes `res.json(await loadTodayPlan({ householdStore, userStore, householdId, timezone, uid, at: now() }))`. `households.js` drops the `buildPlan` and `dueState` imports it no longer uses; `dayKey`, `addDays`, `startOfDay` stay (calendar route); lint reports any left over. Behavior unchanged: `plan-api` and `plan-away-api` pass untouched (TEST-7). The digest re-reads the profile in the loader: one extra read per member per day, for a loader without a branch.

### Step 2. Storage (`db/users.js`)

Read only here: `users/{uid}/pushSubscriptions/{id}` `{ endpoint, keys: { p256dh, auth }, createdAt }` (the shape `push-subscriptions-api` will write); new field `users/{uid}.lastDigestDay` `"YYYY-MM-DD"`, the household-local day of the last handled digest, not in `toProfile` (API-9).

- `listPushTargets()` → `[{ uid, profile, lastDigestDay, subscriptions: [{ id, endpoint, keys }] }]`: one `getDb(projectId).collectionGroup("pushSubscriptions").get()` (no filter, so no extra index), an empty result returns `[]` at once (`getAll` throws with no references, as the existing guard at `db/users.js:97` notes, and no subscription exists until `push-subscriptions-api`); otherwise grouped by `doc.ref.parent.parent.id`; one `getAll` of those users; `profile = toProfile(...)`; users without a profile skipped. Only `runDigest` calls it.
- `deletePushSubscription(uid, id)`: `delete()` (deleting a missing document is a no-op).
- `claimDigestDay(uid, day)` → `true` when it wrote, `false` when already `day` or no profile; one transaction (DATA-5), so two runs or two instances cannot both send (R8):

```javascript
async claimDigestDay(uid, day) {
  const ref = user(uid);
  return getDb(projectId).runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists || snapshot.get("lastDigestDay") === day) {
      return false;
    }
    tx.update(ref, { lastDigestDay: day });
    return true;
  });
},
```

### Step 3. Digest logic, pure (`digest/digest.js`)

- `localTime(at, timeZone)` → `"HH:MM"`: its own `Intl.DateTimeFormat` cache per zone (`"en-GB"`, `hour`/`minute` `"2-digit"`, `hourCycle: "h23"`); not the `dates.js` cache, whose key is only locale and zone.
- `isDigestDue`:

```javascript
const DEFAULT_DIGEST_TIME = "08:00"; // as the Settings form shows when unset (memberPreferences.js)
// TODO(TD-daily-digest-1): quiet hours (version 1 R5, R7) come with digest-quiet-hours.
export function isDigestDue({ at, timezone, digestTime, lastDigestDay }) {
  const day = dayKey(at, timezone);
  const due =
    lastDigestDay !== day &&
    localTime(at, timezone) >= (digestTime ?? DEFAULT_DIGEST_TIME); // "HH:MM" compares as text
  return { due, day };
}
```

- `digestMessage(chores, locale)` → `null` for no chores, else `{ title, body, url: "/today", tag: "daily-digest" }`. Title: count and summed `minutes`: ro `"3 treburi azi · 25 min"` with `new Intl.PluralRules("ro")`: `one` "treabă", `few` "treburi", `other` "de treburi"; en `"1 chore today"` / `"3 chores today"`; a locale other than `en` → ro. Body: the first 5 titles joined by `", "`, then `" +N"` for the rest (titles ≤ 80 characters, so the payload stays far below the ~4 KB push limit).

### Step 4. Run, sender, scheduler (`digest/run.js`)

`runDigest({ userStore, householdStore, send, now })`: `at = now()` once; `listPushTargets()`; for each target, sequentially, inside `try`/`catch`; the `catch` logs `Daily digest failed for <uid>: <error.statusCode ?? error.message>` only, never the error object, since a `WebPushError` carries the endpoint (SEC-10); one member's error never stops the others:

1. `householdId` = last of `profile.householdIds` (D83); none → skip. `getMemberHousehold`; `null` or not a member → skip.
2. `isDigestDue({ at, timezone, digestTime: profile.digestTime, lastDigestDay })`; not due → skip (no chore read).
3. `claimDigestDay(uid, day)`; `false` → skip. The claim comes first (see Risks).
4. `loadTodayPlan({ ..., at })`; `chores = plan.chores.filter((c) => c.notify !== "never")` (after packing, so the content matches Today). An away day gives `chores: []`. `digestMessage(chores, profile.locale)`; `null` → done, the day counts as handled (R10).
5. For each subscription: `await send(subscription, message)`; an error with `statusCode` 404 or 410 → `deletePushSubscription(uid, id)`; other errors → `console.error` with uid, subscription ID and `statusCode` only (SEC-10); the other subscriptions are still tried.

`createPushSender({ publicKey, privateKey, subject })` calls `setVapidDetails(subject, publicKey, privateKey)` once (bad keys throw at start-up) and returns `({ endpoint, keys }, message) => sendNotification({ endpoint, keys }, JSON.stringify(message), { TTL: 6 * 3600, urgency: "low", timeout: 10_000 })`.

`startDigestScheduler(runOnce, { intervalMs = 60_000 } = {})` → `stop()`: `setInterval`; a tick while a run is in flight is skipped; a rejected run is caught and logged by `error.message` (an unhandled rejection would end the process).

### Step 5. Configuration and start-up (`config.js`, `server.js`, `.env.example`)

`loadConfig` adds `push`: `{ publicKey, privateKey, subject }` from the trimmed `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` when all three are set (reusing `parseOptional`), `null` when none, else an error naming the three; and `digestScheduler`: `"on"` → `true`; unset, empty or `"off"` → `false`; anything else → error; `true` with `push === null` → `"DIGEST_SCHEDULER=on needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT"`; `true` with no `firebaseProjectId` → `"DIGEST_SCHEDULER=on needs FIREBASE_PROJECT_ID"` (otherwise every run would fail on `getDb` and log each minute).

`server.js`: when `config.digestScheduler`, inside a `try` like the config one (a key error exits 1 without a stack), build the sender, `createUserStore(config.firebaseProjectId)`, `createHouseholdStore(...)` and `stop = startDigestScheduler(() => runDigest({ userStore, householdStore, send, now: () => new Date() }))`; log `Daily digest scheduler on`; the signal handler calls `stop?.()` before `server.close`. No timer starts in tests.

`.env.example`: `DIGEST_SCHEDULER=off` and the three VAPID lines commented out, with `npx --prefix api web-push generate-vapid-keys` and "never commit the private key" (SEC-6).

## Interfaces and data

No new route. Push payload (for `daily-digest-ui`): JSON `{ title, body, url: "/today", tag: "daily-digest" }`.
Data: reads `users/{uid}/pushSubscriptions/{id}` `{ endpoint, keys }`, deletes dead ones; writes `users/{uid}.lastDigestDay`. Neither is returned by `/me` or the export.
Config: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` or `https:`), `DIGEST_SCHEDULER` (`on`/`off`), kept in `api/.env` only.
New runtime dependency: `web-push` 4.0.0.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/digest.test.js` | edge cases of `isDigestDue`, Europe/Bucharest: 05:59Z not due, 06:00Z due with day `2026-12-10` (`digestTime` 08:00); unset `digestTime` behaves as 08:00 | R6 | new |
| T2 | same | `digestMessage` of 3 chores (10+10+5 min): ro title `"3 treburi azi · 25 min"`, the titles in the body, `url "/today"`; `en` → `"3 chores today · 25 min"`; `[]` → `null` | R9, R10 | new |
| T3 | same | `startDigestScheduler` with `mock.timers`: ticks call the run; a tick during a pending run does not call it again; a rejected run does not throw | R12 | new |
| T4 | `api/test/digest-run.test.js` | emulator, fake `send`: a due member with 3 chores (one `notify: "never"`) gets one message with 2 titles; a second `runDigest` the same day sends nothing; `lastDigestDay` stored | R6, R8, R9 | new |
| T5 | same | first test of the file, before it writes anything: `runDigest` on the empty project resolves and `send` is never called (no `getAll` error); then an away member → no send, `lastDigestDay` set; another member before their digest time → no send, no `lastDigestDay` | R10, R6 | new |
| T6 | same | `send` rejects with `statusCode` 410 for one subscription and 500 for another → the first deleted, the second kept | R11 | new |
| T7 | `api/test/config.test.js` | `DIGEST_SCHEDULER=on` without keys throws; on with the keys but no `FIREBASE_PROJECT_ID` throws; with the three and the project ID → `digestScheduler: true`, `push` set; unset → `false`, `push: null`; one key only → throws | R12 | existing file, new tests |
| — | `plan-api`, `plan-away-api`, `households`, `chores-write`, `me`, `me-export` tests | unchanged behavior after the move | — | existing |

Isolation (TEST-4): `runDigest` reads every subscription of its project, so `digest-run.test.js` uses its own project ID `demo-digest-run` (as `catalog-empty.test.js` does) and needs no Auth user; each test writes its own profiles, household (through the store), chores and subscriptions with the Admin SDK, asserts only on its own uids, and deletes its subscriptions at its end. Times are fixed through `now`.

Commands: `npm --prefix api ci` after the dependency change, then test and lint from `AGENTS.md`. Manual, with the emulators: `DIGEST_SCHEDULER=on` plus generated keys in `api/.env` → `npm --prefix api run dev` logs `Daily digest scheduler on` and keeps running with no subscriptions stored and no error logged over two or three minutes; without the keys it exits 1 with the R12 message; unset → no log, as today.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| TD-daily-digest-1: no quiet hours in `isDigestDue` (`TODO` in `digest/digest.js`) | scope v2 split (version 1 R5, R7) | `digest-quiet-hours` |
| TD-daily-digest-2: each run reads all subscriptions, their profiles and households: 4 members with 2 devices each = 8 + 4 + 4 = 16 reads a minute, about 23 000 a day, close to half the free Firestore quota (50 000 reads a day) | a due-time index (`nextDigestAt`) needs recomputing on every profile and zone change | `deploy` (sizes it, or groups targets per household / indexes the due time) |
| TD-daily-digest-3: nothing stores a subscription yet, so the digest sends nothing outside tests | scope v2 split (version 1 R1–R4) | `push-subscriptions-api`, then `daily-digest-ui` |

## Size

- Production code: about 300 changed lines in 7 code files, moved lines counted on both sides: `todayPlan.js` ~55 (≈50 moved), `households.js` ~5 added / ~50 removed, `db/users.js` ~45, `digest/digest.js` ~45, `digest/run.js` ~70, `config.js` ~25, `server.js` ~14; plus 2 configuration files (`package.json` 1, `.env.example` ~6). New code ≈ 250 lines; comments in `run.js` and `db/users.js` kept short, and `dev-log.md` counts the moved lines on both sides again.
- New runtime dependencies: `web-push` 4.0.0 (the one allowed).
- Increment budget: within ~300 lines and 10 files after the scope v2 split; no development-time fallback.

## Risks

- The claim comes before the plan read and the send: a failed read or a failed send loses that member's digest for the day. Accepted: at most one calm message a day, never two; the error is logged.
- A host that sleeps (free tiers) misses minutes: a later run the same day still sends (R6); a sleeping host is `deploy`'s concern.
- Endpoints are capability URLs: never logged (only uid, subscription ID, status code).
- No allow-list on endpoints yet: only test-written subscriptions exist until `push-subscriptions-api` adds the routes with the push-host check (scope, SSRF).
- The unfiltered collection-group query is expected to need no composite index; the emulator does not enforce indexes, so `deploy` confirms it on the real project.

## Changes since the previous version

Version 3 (critique round 2):

- C1: `listPushTargets` returns `[]` for an empty collection-group result, before `getAll` (Step 2); T5 starts with `runDigest` on the empty project; the manual check watches for no error log with no subscriptions.
- Suggestions: `loadConfig` rejects `DIGEST_SCHEDULER=on` without `FIREBASE_PROJECT_ID` (Step 5, T7); size re-estimated at ≈300 lines (the critique's ≈300–320), comments kept short.

Version 2 (critique round 1):

- C1 / scope v2: R1–R4 removed (`validation/push.js`, `routes/push.js`, the `app.js` mount, `savePushSubscription`, T1–T5 of v1); size rebuilt at ≈290 changed lines in 7 code files; the development-time fallback removed.
- `loadTodayPlan` always reads the profile itself (no optional `profile` branch).
- `deletePushSubscription` is a plain delete (nothing reports its result now).
- Suggestions: TD-daily-digest-2 gives the read count; Risks name the claim before the plan read; Step 4 says what the `catch` logs; T1 (was T6) keeps only the edge cases; `WebPushError` carrying the endpoint is noted in Context.
