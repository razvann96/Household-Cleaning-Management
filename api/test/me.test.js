import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getAuthClient, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// The emulator's default project, with uids of this file only (TEST-4).
const NEW_USER = {
  uid: "me-new",
  displayName: "Ana Pop",
  email: "me-new@example.com",
};
const READER = {
  uid: "me-reader",
  displayName: "Ion Pop",
  email: "me-reader@example.com",
};
// With a profile for the time budget tests, and one that never gets a profile.
const BUDGETER = {
  uid: "me-budgeter",
  displayName: "Maria Pop",
  email: "me-budgeter@example.com",
};
const NO_PROFILE = {
  uid: "me-no-profile",
  displayName: "Dan Pop",
  email: "me-no-profile@example.com",
};
// With a profile for the locale and digest time tests.
const PREFERRER = {
  uid: "me-preferrer",
  displayName: "Elena Pop",
  email: "me-preferrer@example.com",
};
// Its profile is deleted and created again by the PUT locale test.
const LOCALIZER = {
  uid: "me-localizer",
  displayName: "Radu Pop",
  email: "me-localizer@example.com",
};
// With a profile for the away period tests.
const TRAVELER = {
  uid: "me-traveler",
  displayName: "Ioana Pop",
  email: "me-traveler@example.com",
};
// With a profile for the quiet hours tests.
const QUIETER = {
  uid: "me-quieter",
  displayName: "Mihai Pop",
  email: "me-quieter@example.com",
};
// With a profile for the theme tests.
const DECORATOR = {
  uid: "me-decorator",
  displayName: "Sorina Pop",
  email: "me-decorator@example.com",
};
// With a profile for the current household tests (R3, R4).
const SWITCHER = {
  uid: "me-switcher",
  displayName: "Vlad Pop",
  email: "me-switcher@example.com",
};
const BUDGET = { mon: 30, tue: 20, wed: 30, thu: 20, fri: 10, sat: 90, sun: 0 };
// The fixed clock: late on 8 December in UTC (already the 9th in Bucharest), so "yesterday" is the 7th.
const NOW = new Date("2026-12-08T23:30:00Z");

let server;
let url;

const profileDoc = (uid) => getDb(PID).collection("users").doc(uid);

before(async () => {
  for (const user of [
    NEW_USER,
    READER,
    BUDGETER,
    NO_PROFILE,
    PREFERRER,
    LOCALIZER,
    TRAVELER,
    QUIETER,
    DECORATOR,
    SWITCHER,
  ]) {
    await createTestUser(PID, user);
    await profileDoc(user.uid).delete();
  }
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  url = `http://localhost:${server.address().port}/api/me`;
});

after(async () => {
  server.close();
  await closeDb();
});

async function call(method, token, body) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    location: response.headers.get("location"),
    body: await response.json(),
  };
}

// Unsigned, as the emulator accepts them, so only the claim under test is wrong.
function unsignedToken(claims) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const payload = {
    iss: `https://securetoken.google.com/${PID}`,
    aud: PID,
    sub: READER.uid,
    iat: now - 60,
    auth_time: now - 60,
    exp: now + 3600,
    ...claims,
  };
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(payload)}.`;
}

test("/api/me answers 401 without a valid bearer token", async () => {
  const past = Math.floor(Date.now() / 1000) - 7200;
  const headers = [
    {},
    { Authorization: "Basic x" },
    { Authorization: "Bearer abc" },
    { Authorization: `Bearer ${unsignedToken({ aud: "other" })}` },
    {
      Authorization: `Bearer ${unsignedToken({ iat: past, auth_time: past, exp: past + 3600 })}`,
    },
  ];
  for (const header of headers) {
    const response = await fetch(url, { headers: header });
    assert.equal(response.status, 401, JSON.stringify(header));
    assert.ok((await response.json()).error);
  }
});

test("PUT /api/me creates the profile with 201, then refreshes it from a new token with 200", async () => {
  const created = await call("PUT", await idTokenFor(NEW_USER.uid));

  assert.equal(created.status, 201);
  assert.equal(created.location, "/api/me");
  assert.deepEqual(created.body, {
    id: NEW_USER.uid,
    displayName: NEW_USER.displayName,
    email: NEW_USER.email,
    locale: "ro",
    householdIds: [],
  });

  await getAuthClient(PID).updateUser(NEW_USER.uid, {
    displayName: "Ana Ionescu",
  });
  const refreshed = await call("PUT", await idTokenFor(NEW_USER.uid));

  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.body.displayName, "Ana Ionescu");
  assert.deepEqual(refreshed.body.householdIds, []);
});

test("GET /api/me answers 404 without writing before PUT, and the profile after it", async () => {
  const token = await idTokenFor(READER.uid);

  const missing = await call("GET", token);
  assert.equal(missing.status, 404);
  assert.equal((await profileDoc(READER.uid).get()).exists, false);

  await call("PUT", token);
  const found = await call("GET", token);
  assert.equal(found.status, 200);
  assert.equal(found.body.id, READER.uid);
  assert.equal(found.body.displayName, READER.displayName);
  assert.equal(found.body.createdAt, undefined);
});

test("PATCH /api/me stores a valid timeBudget, drops unknown fields, and GET returns it", async () => {
  const token = await idTokenFor(BUDGETER.uid);
  await call("PUT", token);

  const patched = await call("PATCH", token, {
    timeBudget: BUDGET,
    role: "admin",
  });

  assert.equal(patched.status, 200);
  assert.deepEqual(patched.body.timeBudget, BUDGET);
  assert.equal(patched.body.role, undefined);
  const stored = (await profileDoc(BUDGETER.uid).get()).data();
  assert.equal(stored.role, undefined);
  const found = await call("GET", token);
  assert.deepEqual(found.body, patched.body);
});

test("PATCH /api/me with an invalid timeBudget or none answers 400 and changes nothing", async () => {
  const token = await idTokenFor(BUDGETER.uid);
  await call("PUT", token);
  const before = (await profileDoc(BUDGETER.uid).get()).data();
  const sixDays = { ...BUDGET };
  delete sixDays.sun;

  for (const timeBudget of [{ ...BUDGET, mon: 700 }, sixDays]) {
    const invalid = await call("PATCH", token, { timeBudget });
    assert.equal(invalid.status, 400, JSON.stringify(timeBudget));
    assert.ok(invalid.body.fields.timeBudget);
  }
  const empty = await call("PATCH", token, {});
  assert.equal(empty.status, 400);
  assert.ok(empty.body.fields.body);

  assert.deepEqual((await profileDoc(BUDGETER.uid).get()).data(), before);
});

test("PATCH /api/me with only a locale changes it and keeps the time budget; only unknown fields answer 400", async () => {
  const token = await idTokenFor(PREFERRER.uid);
  await call("PUT", token);
  await call("PATCH", token, { timeBudget: BUDGET });

  const patched = await call("PATCH", token, { locale: "en" });

  assert.equal(patched.status, 200);
  assert.equal(patched.body.locale, "en");
  assert.deepEqual(patched.body.timeBudget, BUDGET);
  const unknownOnly = await call("PATCH", token, { role: "admin" });
  assert.equal(unknownOnly.status, 400);
  assert.ok(unknownOnly.body.fields.body);
});

test("PATCH /api/me with an unsupported locale answers 400 and changes nothing", async () => {
  const token = await idTokenFor(PREFERRER.uid);
  await call("PUT", token);
  const before = (await profileDoc(PREFERRER.uid).get()).data();

  const invalid = await call("PATCH", token, { locale: "fr" });

  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.fields.locale);
  assert.deepEqual((await profileDoc(PREFERRER.uid).get()).data(), before);
});

test("PATCH /api/me stores a valid digestTime and GET returns it; other shapes answer 400", async () => {
  const token = await idTokenFor(PREFERRER.uid);
  await call("PUT", token);

  const patched = await call("PATCH", token, { digestTime: "07:30" });
  assert.equal(patched.status, 200);
  const found = await call("GET", token);
  assert.equal(found.body.digestTime, "07:30");

  for (const digestTime of ["7:30", "24:00", 730]) {
    const invalid = await call("PATCH", token, { digestTime });
    assert.equal(invalid.status, 400, JSON.stringify(digestTime));
    assert.ok(invalid.body.fields.digestTime);
  }
});

test("PATCH /api/me stores an away period with another field, and away: null alone removes it", async () => {
  const token = await idTokenFor(TRAVELER.uid);
  await call("PUT", token);
  const away = { from: "2026-12-20", to: "2026-12-27" };

  const patched = await call("PATCH", token, { away, digestTime: "08:00" });
  assert.equal(patched.status, 200);
  assert.deepEqual(patched.body.away, away);
  const found = await call("GET", token);
  assert.deepEqual(found.body.away, away);
  assert.equal(found.body.digestTime, "08:00");

  const cleared = await call("PATCH", token, { away: null });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.away, undefined);
  const reread = await call("GET", token);
  assert.equal(reread.body.away, undefined);
  assert.equal(reread.body.digestTime, "08:00");
  assert.equal(reread.body.displayName, TRAVELER.displayName);
  assert.equal(
    Object.hasOwn((await profileDoc(TRAVELER.uid).get()).data(), "away"),
    false,
  );
});

test("PATCH /api/me rejects an invalid away period with 400 and changes nothing; the limits pass", async () => {
  const token = await idTokenFor(TRAVELER.uid);
  await call("PUT", token);
  const before = (await profileDoc(TRAVELER.uid).get()).data();

  for (const away of [
    { from: "2026-12-20", to: "2026-12-19" }, // to before from
    { from: "2026-12-10", to: "2027-03-10" }, // 91 days
    { from: "2026-12-01", to: "2026-12-06" }, // ended two days before the UTC today
    { from: "2027-12-09", to: "2027-12-10" }, // starts 366 days ahead
    { from: "2026-12-20", to: "2026-12-27", note: "x" }, // extra key
    { from: "2026-02-30", to: "2026-03-02" }, // not a real day
    "2026-12-20", // not an object
    ["2026-12-20", "2026-12-27"],
  ]) {
    const invalid = await call("PATCH", token, { away });
    assert.equal(invalid.status, 400, JSON.stringify(away));
    assert.ok(invalid.body.fields.away);
  }
  assert.deepEqual((await profileDoc(TRAVELER.uid).get()).data(), before);

  for (const away of [
    { from: "2026-12-10", to: "2027-03-09" }, // 90 days
    { from: "2026-12-01", to: "2026-12-07" }, // ends yesterday
  ]) {
    const valid = await call("PATCH", token, { away });
    assert.equal(valid.status, 200, JSON.stringify(away));
  }
});

test("PATCH /api/me stores quiet hours across midnight and GET returns them; quietHours: null removes them", async () => {
  const token = await idTokenFor(QUIETER.uid);
  await call("PUT", token);
  const quietHours = { from: "22:00", to: "07:00" };

  const patched = await call("PATCH", token, { quietHours });
  assert.equal(patched.status, 200);
  assert.deepEqual(patched.body.quietHours, quietHours);
  const found = await call("GET", token);
  assert.deepEqual(found.body.quietHours, quietHours);

  const cleared = await call("PATCH", token, { quietHours: null });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.quietHours, undefined);
  const reread = await call("GET", token);
  assert.equal(reread.body.quietHours, undefined);
  assert.equal(
    Object.hasOwn((await profileDoc(QUIETER.uid).get()).data(), "quietHours"),
    false,
  );
});

test("PATCH /api/me rejects invalid quiet hours with 400 and changes nothing", async () => {
  const token = await idTokenFor(QUIETER.uid);
  await call("PUT", token);
  const before = (await profileDoc(QUIETER.uid).get()).data();

  for (const quietHours of [
    { from: "25:00", to: "07:00" }, // not a time
    { from: 2200, to: "07:00" }, // not a string
    { from: "22:00" }, // missing key
    { from: "22:00", to: "07:00", note: "x" }, // extra key
    "22:00-07:00", // not an object
    { from: "22:00", to: "22:00" }, // an empty window
  ]) {
    const invalid = await call("PATCH", token, { quietHours });
    assert.equal(invalid.status, 400, JSON.stringify(quietHours));
    assert.ok(invalid.body.fields.quietHours);
  }
  assert.deepEqual((await profileDoc(QUIETER.uid).get()).data(), before);
});

test("PATCH /api/me stores the theme and GET returns only palette and mode (R2)", async () => {
  const token = await idTokenFor(DECORATOR.uid);
  await call("PUT", token);
  const theme = { palette: "lavender", mode: "dark" };

  const patched = await call("PATCH", token, { theme, unknown: "x" });
  assert.equal(patched.status, 200);
  assert.deepEqual(patched.body.theme, theme);
  assert.equal(patched.body.unknown, undefined);
  const found = await call("GET", token);
  assert.deepEqual(found.body.theme, theme);
});

test("PATCH /api/me rejects an invalid theme with 400 and changes nothing (R2)", async () => {
  await profileDoc(DECORATOR.uid).delete();
  const token = await idTokenFor(DECORATOR.uid);
  await call("PUT", token);
  const before = (await profileDoc(DECORATOR.uid).get()).data();

  for (const theme of [
    { palette: "pink", mode: "dark" }, // unknown palette
    { palette: "sage", mode: "dim" }, // unknown mode
    { palette: "sage", mode: "dark", extra: 1 }, // extra key
    { palette: "sage" }, // missing key
    null, // not clearable
    "sage-dark", // not an object
  ]) {
    const invalid = await call("PATCH", token, { theme });
    assert.equal(invalid.status, 400, JSON.stringify(theme));
    assert.ok(invalid.body.fields.theme);
  }
  assert.deepEqual((await profileDoc(DECORATOR.uid).get()).data(), before);
  const found = await call("GET", token);
  assert.equal(found.body.theme, undefined);
});

test("PATCH /api/me stores an own currentHouseholdId; a non-string answers 400 and another household 403, writing nothing (R3)", async () => {
  const token = await idTokenFor(SWITCHER.uid);
  await call("PUT", token);
  // Membership is the profile's list; the households themselves are not read by PATCH.
  await profileDoc(SWITCHER.uid).update({
    householdIds: ["me-home-a", "me-home-b"],
  });

  const patched = await call("PATCH", token, {
    currentHouseholdId: "me-home-a",
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.currentHouseholdId, "me-home-a");
  assert.equal((await call("GET", token)).body.currentHouseholdId, "me-home-a");

  const before = (await profileDoc(SWITCHER.uid).get()).data();
  for (const currentHouseholdId of [42, null, "../x"]) {
    const invalid = await call("PATCH", token, { currentHouseholdId });
    assert.equal(invalid.status, 400, JSON.stringify(currentHouseholdId));
    assert.ok(invalid.body.fields.currentHouseholdId);
  }
  const foreign = await call("PATCH", token, {
    currentHouseholdId: "me-home-other",
    locale: "en",
  });
  assert.equal(foreign.status, 403);
  assert.equal(foreign.body.error, "Not a member of this household");
  assert.deepEqual((await profileDoc(SWITCHER.uid).get()).data(), before);
});

test("GET /api/me resolves a stored currentHouseholdId the profile no longer lists to the last household (R4)", async () => {
  const token = await idTokenFor(SWITCHER.uid);
  await call("PUT", token);
  await profileDoc(SWITCHER.uid).update({
    householdIds: ["me-home-a", "me-home-b"],
    currentHouseholdId: "me-home-gone",
  });

  const found = await call("GET", token);

  assert.equal(found.status, 200);
  assert.equal(found.body.currentHouseholdId, "me-home-b");
});

test("PUT /api/me takes the locale for a new profile only, and falls back to ro for an unsupported one", async () => {
  await profileDoc(LOCALIZER.uid).delete();
  const token = await idTokenFor(LOCALIZER.uid);

  const created = await call("PUT", token, { locale: "en" });
  assert.equal(created.status, 201);
  assert.equal(created.body.locale, "en");
  const refreshed = await call("PUT", token, { locale: "ro" });
  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.body.locale, "en");

  await profileDoc(LOCALIZER.uid).delete();
  const fallback = await call("PUT", token, { locale: "fr" });
  assert.equal(fallback.status, 201);
  assert.equal(fallback.body.locale, "ro");
});

test("PATCH /api/me without a profile answers 404 and creates none", async () => {
  const token = await idTokenFor(NO_PROFILE.uid);

  const response = await call("PATCH", token, { timeBudget: BUDGET });

  assert.equal(response.status, 404);
  assert.equal((await profileDoc(NO_PROFILE.uid).get()).exists, false);
});
