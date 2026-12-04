---
task: auth-api
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Authentication and membership in the API

## Summary

An `authenticate` middleware verifies Firebase ID tokens with the Admin SDK (from the one app in `firestore.js`). `PUT /api/me` creates or refreshes the caller's `users/{uid}` profile in a transaction, and `GET /api/me` reads it. `requireMember` gates every household route: 401, then 404, then 403. The demo seed adds Auth emulator users and profiles, and a `token` command prints an emulator ID token. Every household test now sends a real Auth emulator token.

## Context

- `api/src/db/firestore.js`: one lazy app; Auth must come from it (DATA-4) and stay lazy (D20).
- `api/src/routes/households.js`: `router.param` allow-lists the ID (SEC-9), reads, answers 404; open (`TODO(TD-read-api-1)`).
- `api/src/db/households.js`: `getHousehold` never returns `memberIds`; its only callers are the router's param handler and the fake store in `households.test.js` (the seed tests do not call it). `members` is an array in `households.test.js` and a map in the seed; both fixtures have `memberIds`.- `api/src/seed/demo.js`: guards (Firestore host, `demo-` prefix), then `replaceHousehold`; member uids from `households.js` (`TODO(TD-seed-data-1)`).
- Auth emulator (`firebase-tools/lib/emulator/auth/server.js`): every `?key=` sign-in goes to the default project (`--project demo-household-cleaning`, exported by `emulators:exec` as `GCLOUD_PROJECT`); `signInWithCustomToken` creates missing users.
- Admin SDK, emulator mode (`token-verifier.js`): no signature check, but `aud` (= app project ID), `iss`, `exp`, `sub` are checked; errors carry `auth/...` codes (`argument-error`, `id-token-expired`, `uid-already-exists`, `user-not-found`); `createCustomToken` signs nothing (`EmulatedSigner`).
- Hence: token-using test files use `process.env.GCLOUD_PROJECT` for Firestore and Auth (one app per process), with file-unique document IDs and uids (TEST-4).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/db/firestore.js` | modify | private lazy `getApp(projectId)`; `getDb` uses it; new `getAuthClient(projectId)`; `ID_PATTERN` moves here (a document-ID rule, shared by router and middleware) |
| 2 | `api/src/middleware/auth.js` | create | `authenticate({ projectId })` (R1) |
| 3 | `api/src/db/users.js` | create | users storage module: `getProfile`, `upsertProfile` (transaction), `saveProfile` (seed) (R2, R3, R5) |
| 4 | `api/src/routes/me.js` | create | `GET /` and `PUT /` (R2, R3) |
| 5 | `api/src/db/households.js` | modify | `getHousehold` is replaced by `getMemberHousehold(householdId, uid)`: one read, returns `{ household, isMember }` or `null` (R4) |
| 6 | `api/src/routes/households.js` | modify | the param handler becomes `requireMember(householdStore)`; imports `ID_PATTERN` from `db/firestore.js`; TODO removed (R4) |
| 7 | `api/src/app.js` | modify | mount `authenticate` on `/api/me` and `/api/households`; inject `userStore` (R1–R4) |
| 8 | `api/src/seed/demo.js` | modify | Auth host guard; Auth users and profiles for the demo members (R5) |
| 9 | `api/src/seed/households.js` | modify | delete the `TODO(TD-seed-data-1)` line (R5) |
| 10 | `api/src/seed/token.js` | create | `signInEmulatorUser`, `printToken`, and the CLI entry when run directly (R6) |
| 11 | `api/package.json` | modify | script `"token": "node --env-file=.env src/seed/token.js"` (R6) |
| 12 | `api/.env.example` | modify | `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` with a comment (R7) |
| 13 | `api/test/helpers/auth.js` | create | `createTestUser(projectId, { uid, displayName, email })` (create or update) and `idTokenFor(uid)` via `signInEmulatorUser` |
| 14 | `api/test/me.test.js` | create | T1–T3 |
| 15 | `api/test/households.test.js` | modify | T4, T5 (R4/R7) |
| 16 | `api/test/seed-demo.test.js` | modify | T6, T7 (R5, R6) |
| 17 | `api/test/seed-guard.test.js` | modify | T8, T9 |
| 18 | `api/test/seed-generate.test.js` | modify | import `ID_PATTERN` from `../src/db/firestore.js` |

`README.md` (curls with a token, R7), the known issue about the web pages answering 401, the `docs/ARCHITECTURE.md` rows for `getMemberHousehold` and `ID_PATTERN`, and the closing of TD-read-api-1 and TD-seed-data-1 belong to task-doc-updates (`AGENTS.md`, project documents).

## Steps

### Step 1. Auth from the one app (`firestore.js`)

Extract `getApp(projectId)`: it throws `FIREBASE_PROJECT_ID is not set` before the cache (keep the existing comment), then `app ??= initializeApp({ projectId })`. `getDb` becomes `db ??= getFirestore(getApp(projectId))`. Add `export const getAuthClient = (projectId) => getAuth(getApp(projectId))` (`firebase-admin/auth`). Leave `closeDb` as it is: deleting the app also closes Auth. Move `export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;` here from `routes/households.js`, with the comment "Allowed document IDs: a decoded `/` would read another path (SEC-9)".

### Step 2. `authenticate` (`middleware/auth.js`)

A factory so that `getAuthClient` runs only on a request that has a token (D20). It answers directly instead of throwing, so TD-api-foundation-F1 stays out of scope. It never logs the token or the header (SEC-10); `morgan("dev")` logs no headers.

```javascript
const BEARER = /^Bearer (\S+)$/;
export function authenticate({ projectId }) {
  return async (req, res, next) => {
    const token = BEARER.exec(req.get("Authorization") ?? "")?.[1];
    if (!token) {
      return res.status(401).json({ error: "Authentication required" });
    }
    let decoded;
    try {
      decoded = await getAuthClient(projectId).verifyIdToken(token);
    } catch (error) {
      if (!error.code?.startsWith("auth/")) throw error; // configuration or network: 500
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    // The uid becomes a document ID; a custom-token uid could contain "/" (SEC-9).
    if (!ID_PATTERN.test(decoded.uid)) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    req.user = { uid: decoded.uid, email: decoded.email ?? null, name: decoded.name ?? null };
    next();
  };
}
```

`ID_PATTERN` is imported from `db/firestore.js` (step 1), so the middleware does not depend on a router.

### Step 3. Users storage (`db/users.js`)

`createUserStore(projectId)` calls `getDb` only inside its methods (D20). `toProfile(id, data)` picks `{ id, displayName, email, locale, householdIds }`, so `createdAt` never leaves the module (API-9). `getProfile(uid)` returns the profile or `null`. `upsertProfile({ uid, email, name })` runs one transaction (DATA-5) and returns `{ created, profile }`:

```javascript
return db.runTransaction(async (tx) => {
  const snapshot = await tx.get(ref);
  const fresh = { displayName: name, email }; // null, never undefined: Firestore rejects undefined
  if (snapshot.exists) {
    tx.update(ref, fresh);
    return { created: false, profile: toProfile(uid, { ...snapshot.data(), ...fresh }) };
  }
  const data = { ...fresh, locale: "ro", householdIds: [], createdAt: FieldValue.serverTimestamp() };
  tx.set(ref, data);
  return { created: true, profile: toProfile(uid, data) };
});
```

- `saveProfile(uid, { displayName, email, householdIds })` does `set` with `locale: "ro"` and `createdAt: FieldValue.serverTimestamp()`. A full overwrite makes the seed idempotent.

### Step 4. `/api/me` routes (`routes/me.js`)

`createMeRouter({ userStore })`. `GET /` answers 200 with the profile, or 404 `{ error: "Profile not found" }`, and never writes (API-2). `PUT /` ignores the body and calls `upsertProfile(req.user)`: 201 with `Location: /api/me` for a new profile (API-3), otherwise 200.

### Step 5. Membership (`db/households.js`, `routes/households.js`)

Replace `getHousehold` with `getMemberHousehold(householdId, uid)`: one `get()`, `null` when missing, otherwise `{ household: { id, name, timezone, ownerId, members }, isMember: (memberIds ?? []).includes(uid) }`. The explicit pick stays inline (one caller, no helper) with its API-9 comment; `memberIds` never leaves the module.

In the router, replace the param handler with a named `requireMember(householdStore)` and delete the `TODO(TD-read-api-1)` line:

```javascript
function requireMember(householdStore) {
  return async (req, res, next, householdId) => {
    const found = ID_PATTERN.test(householdId)
      ? await householdStore.getMemberHousehold(householdId, req.user.uid)
      : null;
    if (!found) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (!found.isMember) {
      return res.status(403).json({ error: "Not a member of this household" }); // SEC-5
    }
    res.locals.household = found.household;
    next();
  };
}
```

### Step 6. Wiring (`app.js`)

Add the option `userStore = createUserStore(firebaseProjectId)`; build `requireAuth = authenticate({ projectId: firebaseProjectId })`; mount `app.use("/api/me", requireAuth, createMeRouter({ userStore }))` and put `requireAuth` before `createHouseholdsRouter(...)`, so 401 comes before any household read (R4). Catalog and health stay public.

### Step 7. Demo members in Auth and `users` (`seed/demo.js`, `seed/households.js`)

- Guards, in order: Firestore host, `demo-` prefix, then new: `FIREBASE_AUTH_EMULATOR_HOST` set (`"FIREBASE_AUTH_EMULATOR_HOST is not set: demo users go only to the emulator (DATA-7)"`); this order keeps the existing guard tests valid.
- After each `replaceHousehold(demo)`, for each `[uid, { name }]` of `demo.household.members`: `updateUser(uid, { displayName: name, email: \`${uid}@example.com\` })`, on `auth/user-not-found` `createUser` with the uid (idempotent, R5); then `userStore.saveProfile(uid, { displayName: name, email, householdIds: [demo.id] })`.
- Add `, N members` to the log line; delete the `TODO(TD-seed-data-1)` line in `seed/households.js`.

### Step 8. Token command (`seed/token.js`)

- `signInEmulatorUser({ auth, uid, emulatorHost })`: `auth.createCustomToken(uid)`, then `fetch` `POST http://${emulatorHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator` with `{ token, returnSecureToken: true }`. A response that is not ok throws `Error(body.error?.message)`. Returns `idToken`. Tests reuse it.
- `printToken({ env, uid, log })` returns the exit code: 1 without a `uid`; 1 without the Auth host or the `demo-` prefix, with the seed's messages, before any SDK call (R6, DATA-7); 1 with `User <uid> does not exist in the Auth emulator` when `auth.getUser(uid)` throws `auth/user-not-found`, because the emulator would otherwise create the user at sign-in. On success it prints only the token (`log.log(token)`, the purpose of the command) and returns 0.
- CLI entry in the same file, to stay within the budget: when `process.argv[1] === fileURLToPath(import.meta.url)` (not `import.meta.main`: `engines` allows Node 22), set `exitCode` from `printToken({ env: process.env, uid: process.argv[2] })`, catch errors like `seed/cli.js` and call `closeDb()` in `finally`.

### Step 9. Configuration and tests

Add the `token` script; in `.env.example`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` with the comment "Auth emulator; the API accepts emulator tokens only while this is set; remove it for the real project". Then the tests below; `node --test` also loads `test/helpers/auth.js`, a file with no tests, which passes.

## Interfaces and data

| Method and path | Request | Responses |
| --- | --- | --- |
| `GET /api/me` | `Authorization: Bearer <idToken>` | 200 `{ id, displayName, email, locale, householdIds }`; 404 `{ error }`; 401 `{ error }` |
| `PUT /api/me` | the same header; the body is ignored | 201 profile with `Location: /api/me` (created); 200 profile (refreshed); 401 |
| `GET /api/households/:householdId[/...]` | the same header now required | as before, plus 401 (no or invalid token, before any read) and 403 (not in `memberIds`) |

- Command: `npm --prefix api run token -- <uid>` prints the ID token and exits 0; it exits 1 on a missing uid, no Auth host, a project without `demo-`, or an unknown user.
- Data: new collection `users/{uid}` with `displayName`, `email` (string or `null`), `locale` (`"ro"`), `householdIds` (array), `createdAt` (Timestamp, never returned). Households are unchanged; membership is read from `memberIds`.
- Configuration: `FIREBASE_AUTH_EMULATOR_HOST` in `api/.env`. No new dependency (`firebase-admin/auth` is part of D19).

## Tests

`PID` = `process.env.GCLOUD_PROJECT`, the emulator's default project.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me.test.js` (`PID`, uids `me-*`) | `GET /api/me` answers 401 for each of these: no header, `Basic x`, `Bearer abc`, an unsigned token with a wrong `aud`, an unsigned token with a past `exp` | R1 | new |
| T2 | `api/test/me.test.js` | `PUT /api/me` for a new user: 201, `Location`, `{ id, displayName, email, locale: "ro", householdIds: [] }`. After `updateUser` with a new name and a new token, `PUT` answers 200 with the new name and the same `householdIds` | R1, R2 | new |
| T3 | `api/test/me.test.js` | `GET /api/me` before `PUT`: 404 and no `users/{uid}` document; after `PUT`: 200 with the profile | R3 | new |
| T4 | `api/test/households.test.js` | the fixture moves to `PID` with household `read-api-h1`, member `read-api-member` in `memberIds` and `members`; every existing call sends the member's token (requirement changed by R4, TEST-7). The fake-store test gets `firebaseProjectId: PID`, a token and `getMemberHousehold` in its fake, and is renamed "the household route reads through the injected store" | R4, R7 | existing, changed |
| T5 | `api/test/households.test.js` | no token: 401 for `/read-api-h1` and `/nope`; outsider token: 403; member token on `/nope` and `/a%2Fb`: 404 (kept in the existing 404 test) | R4 | new |
| T6 | `api/test/seed-demo.test.js` | the project moves to `PID`, `other` becomes `seed-other`, and `ENV` gains `FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST` (else the step 7 guard fails both runs). After two runs, each demo member exists once in Auth (`getUsers` by uid, count = 4) with its name, and `users/{uid}.householdIds` is `[<its household>]` | R5 | new |
| T7 | `api/test/seed-demo.test.js` | `printToken` for `demo-apartment-1` (captured `log`) returns 0; that token gets 200 from `GET /api/households/demo-apartment`. The existing "API serves the seeded household" test uses that token | R6, R7 | new / existing changed |
| T8 | `api/test/seed-guard.test.js` | the seed without `FIREBASE_AUTH_EMULATOR_HOST` (with the other variables valid) exits 1 with the DATA-7 message and writes no household | R5 | new |
| T9 | `api/test/seed-guard.test.js` | `printToken` without the Auth host and with `household-cleaning` exits 1; for an unknown uid it exits 1 and creates no Auth user | R6 | new |

Unsigned tokens for T1: a header `{"alg":"none","typ":"JWT"}` and a payload with `iss: https://securetoken.google.com/<PID>`, `sub`, `iat`, `auth_time`, and either `aud: "other"` or `exp` in the past, base64url-encoded, ending with `.`. Before writing T1, confirm with a one-line `node -e` inside `emulators:exec` that both are rejected.

Existing tests to run again: all of them (`npm --prefix api test`); the catalog, health, app and config tests do not change.

Commands: `npm --prefix api test`, then `npm --prefix api run lint` (nothing reported). Manual check (Git Bash, emulators running, seed done): `TOKEN=$(npm --prefix api run --silent token -- demo-apartment-1)`, then `curl -i -H "Authorization: Bearer $TOKEN" localhost:3000/api/households/demo-apartment` answers 200; with `demo-studio-1`'s token, 403; without the header, 401.

## Placeholders and tech debt

None. TD-read-api-1 and TD-seed-data-1 are removed (their TODO lines are deleted in steps 5 and 7).

## Size

- Production code: about 255 changed lines in 10 source files (steps 1–8); dropping `getHousehold` instead of extracting `toHousehold` saves a few lines, moving `ID_PATTERN` adds none. Two configuration files change by one to three lines each (`package.json`, `.env.example`). New runtime dependencies: none.
- Increment budget: fits at the limit (10 files). The scope estimated 8; the token command and the TODO removal in `seed/households.js` add two.

## Risks

- Tests now share the emulator's default project: a collision of document IDs or uids between files. Mitigation: file-specific prefixes (`read-api-*`, `me-*`, `seed-*`, `demo-*` only in `seed-demo.test.js`).
- The token command signs in to the emulator's default project. If `FIREBASE_PROJECT_ID` in `.env` differs from `--project` of `run emulators`, the token fails `aud` (401). Both are `demo-household-cleaning`; task-doc-updates notes it in the README.
- Every household route needs a token: the web Rooms pages answer 401 until `auth-web-google` (a known issue, recorded by task-doc-updates).
- `auth/internal-error` from a failed download of Google's public keys answers 401 instead of 500 (real project only). Accepted: the client sees an authentication failure and can retry.

## Changes since the previous version

| Critique item | Change |
| --- | --- |
| C1 | `getHousehold` is replaced by `getMemberHousehold` (Files 5, Step 5); no `toHousehold` helper; Context corrected. The `docs/ARCHITECTURE.md` row for `db/households.js` is updated by task-doc-updates |
| Suggestion: seed-demo `ENV` | T6 adds `FIREBASE_AUTH_EMULATOR_HOST` to `ENV` |
| Suggestion: fake-store test name | T4 renames it |
| Suggestion: `ID_PATTERN` location | moved to `db/firestore.js` (Step 1), no new file; `seed-generate.test.js` import updated (Files 18) |
| Suggestion: `import.meta.main` | kept the `argv` comparison (Step 8), since `engines` is `>=22` |
