# Testing standards

Scope: automated and manual tests. Rule IDs (`TEST-<n>`) are cited in plans, critiques and reviews. The rules come from the PWCC course: [Express](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/backend-in-javascript/express) ("Testarea API-ului") and [REST APIs](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/backend-in-javascript/api-rest) ("Testarea unui API din terminal").

## TEST-1. node:test, assert and fetch

API tests use the built-in `node:test` and `node:assert/strict`, in `api/test/*.test.js`; `npm --prefix api test` runs them (`node --test`, inside `firebase emulators:exec` once the API uses Firestore). Web tests use Vitest, as create-vue sets it up, in `__tests__/` folders next to the code; they run with `vitest run`. End-to-end tests use Playwright (`@playwright/test`, as create-vue's e2e option sets it up), in `web/e2e/*.spec.js`; they run in Chromium against the emulators with `npm --prefix web run test:e2e`, separately from the unit suites. No other test framework.

## TEST-2. HTTP tests start the app on a free port

```javascript
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";

let server;
let baseUrl;

before(async () => {
  server = createApp(/* test configuration */).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => server.close());
```

## TEST-3. Essential tests only

For each requirement: the success path, and the error cases that protect security or data (401, 403, 409, invalid input that would corrupt data). No exhaustive input matrices; one test per behavior.

## TEST-4. Independent tests

Every test file uses its own temporary data (its own documents on the emulator, or a separate emulator project ID) and does not depend on the order of the tests. Test data never touches development or production data.

## TEST-5. No real external services

Firestore and Authentication tests run on the Firebase emulators (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`); test users and their ID tokens come from the Auth emulator. Tests do not call services on the Internet.

## TEST-6. Test names describe behavior

`"DELETE /api/households/:householdId/rooms/:roomId with chores in the room returns 409"`, not `"test 3"`.

## TEST-7. Existing tests keep passing

A task never deletes or weakens an existing test to make the suite pass. A test changes only when its requirement changed, and the plan says so.

## TEST-8. Manual tests are repeatable

Manual requests for an endpoint are kept in the repository, as curl commands in `README.md` or in an API collection (for example Postman), so that anyone can run them again.
