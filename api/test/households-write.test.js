import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import en from "../src/catalog/names/en.json" with { type: "json" };
import { createApp } from "../src/app.js";
import { startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "write-api-owner";
const MEMBER = "write-api-member";
const NO_PROFILE = "write-api-no-profile";
const MANY = "write-api-many";
const SHARED = "write-api-shared";
const NOW = new Date("2026-12-05T10:00:00Z");

let server;
let baseUrl;
const tokens = {};

before(async () => {
  for (const uid of [OWNER, MEMBER, NO_PROFILE, MANY]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  await getDb(PID).collection("users").doc(NO_PROFILE).delete();
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
  for (const uid of [OWNER, MEMBER, MANY]) {
    await call("PUT", "/api/me", { uid });
  }
  await getDb(PID)
    .collection("households")
    .doc(SHARED)
    .set({
      name: "Shared",
      timezone: "Europe/Bucharest",
      ownerId: OWNER,
      members: {
        [OWNER]: { name: "Owner", role: "owner" },
        [MEMBER]: { name: "Member", role: "member" },
      },
      memberIds: [OWNER, MEMBER],
    });
});

after(async () => {
  server.close();
  await closeDb();
});

async function call(method, path, { uid = OWNER, body } = {}) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${baseUrl}${path}`, {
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

const create = (body, uid = OWNER) =>
  call("POST", "/api/households", { uid, body });

test("POST /api/households builds a house from the template and links it to the caller", async () => {
  const created = await create({
    name: "  Casa  ",
    timezone: "Europe/Bucharest",
    templateId: "house",
  });
  const { id } = created.body;

  assert.equal(created.status, 201);
  assert.equal(created.location, `/api/households/${id}`);
  assert.equal(created.body.name, "Casa");
  assert.deepEqual(created.body, (await call("GET", created.location)).body);
  assert.deepEqual(created.body.members, {
    [OWNER]: { name: OWNER, role: "owner" },
  });

  const rooms = (await call("GET", `${created.location}/rooms`)).body;
  const chores = (await call("GET", `${created.location}/chores`)).body;
  assert.equal(rooms.length, 11);
  assert.ok(rooms.some((room) => room.id === "bedroom-2"));
  assert.equal(chores.length, 85);
  assert.ok(chores.every((c) => c.assignee === null && c.lastDoneAt === null));
  assert.equal(
    rooms.reduce((sum, room) => sum + room.choreCount, 0),
    85,
  );
  const profile = (await call("GET", "/api/me")).body;
  assert.ok(profile.householdIds.includes(id));
});

test("a created household becomes the current one (R6)", async () => {
  await getDb(PID)
    .collection("users")
    .doc(MEMBER)
    .update({ householdIds: [SHARED], currentHouseholdId: SHARED });

  const created = await create(
    { name: "Second", timezone: "Europe/Bucharest", templateId: "studio" },
    MEMBER,
  );

  assert.equal(created.status, 201);
  const profile = (await call("GET", "/api/me", { uid: MEMBER })).body;
  assert.deepEqual(profile.householdIds, [SHARED, created.body.id]);
  assert.equal(profile.currentHouseholdId, created.body.id);
  // Stored, not only the fallback to the newest: a later list order cannot bring A back.
  const stored = await getDb(PID).collection("users").doc(MEMBER).get();
  assert.equal(stored.get("currentHouseholdId"), created.body.id);
});

test("the names follow the locale in the body, else the profile's locale", async () => {
  const english = await create({
    name: "Studio",
    timezone: "Europe/Bucharest",
    templateId: "studio",
    locale: "en",
  });
  const romanian = await create({
    name: "Garsonieră",
    timezone: "Europe/Bucharest",
    templateId: "studio",
  });

  const kitchen = async ({ location }) =>
    (await call("GET", `${location}/rooms/kitchen`)).body.name;
  assert.equal(await kitchen(english), "Kitchen");
  assert.equal(await kitchen(romanian), "Bucătărie");
  const chores = (await call("GET", `${english.location}/chores`)).body;
  const chore = chores[0];
  assert.equal(chore.title, en.catalog.chores[chore.id.split("--")[1]]);
});

test("invalid household data answers 400 naming the field and links nothing", async () => {
  const valid = {
    name: "Casa",
    timezone: "Europe/Bucharest",
    templateId: "studio",
  };
  const linked = (await call("GET", "/api/me")).body.householdIds;
  for (const [field, value] of [
    ["name", "   "],
    ["timezone", "Mars/Base"],
    ["timezone", "+01:00"],
    ["templateId", "castle"],
    ["locale", "fr"],
  ]) {
    const { status, body } = await create({ ...valid, [field]: value });
    assert.equal(status, 400, `${field}: ${value}`);
    assert.deepEqual(Object.keys(body.fields), [field], `${field}: ${value}`);
  }
  assert.deepEqual((await call("GET", "/api/me")).body.householdIds, linked);
});

test("creating answers 409 without a profile and for an 11th owned household", async () => {
  const body = { name: "Casa", timezone: "UTC", templateId: "studio" };
  const db = getDb(PID);

  const noProfile = await create(body, NO_PROFILE);
  assert.equal(noProfile.status, 409);
  const written = await db
    .collection("households")
    .where("ownerId", "==", NO_PROFILE)
    .get();
  assert.equal(written.size, 0);

  for (let index = 1; index <= 10; index += 1) {
    await db
      .collection("households")
      .doc(`write-api-many-${index}`)
      .set({ name: `H${index}`, ownerId: MANY, memberIds: [MANY] });
  }
  const eleventh = await create(body, MANY);
  assert.equal(eleventh.status, 409);
  assert.ok(eleventh.body.error);
});

test("PATCH renames for the owner only and checks the request", async () => {
  const path = `/api/households/${SHARED}`;

  const renamed = await call("PATCH", path, { body: { name: "Acasă" } });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.name, "Acasă");
  assert.equal(renamed.body.timezone, "Europe/Bucharest");
  assert.equal((await call("GET", path)).body.name, "Acasă");

  const cases = [
    [403, path, { uid: MEMBER, body: { name: "X" } }],
    [401, path, { uid: null, body: { name: "X" } }],
    [404, "/api/households/write-api-nope", { body: { name: "X" } }],
    [400, path, { body: {} }],
  ];
  for (const [expected, target, options] of cases) {
    const { status, body } = await call("PATCH", target, options);
    assert.equal(status, expected, `${expected}`);
    assert.ok(body.error, `${expected}`);
  }
});

test("a new time zone keeps each chore due on the same calendar day", async () => {
  const created = await create({
    name: "Casa",
    timezone: "Europe/Bucharest",
    templateId: "studio",
  });
  const chores = (await call("GET", `${created.location}/chores`)).body;
  const choreId = chores[0].id;
  await getDb(PID)
    .collection("households")
    .doc(created.body.id)
    .collection("chores")
    .doc(choreId)
    .update({ nextDueAt: startOfDay("2026-12-10", "Europe/Bucharest") });

  const patched = await call("PATCH", created.location, {
    body: { timezone: "America/New_York" },
  });

  assert.equal(patched.status, 200);
  assert.equal(patched.body.timezone, "America/New_York");
  const moved = (await call("GET", `${created.location}/chores`)).body;
  assert.equal(
    moved.find((chore) => chore.id === choreId).nextDueAt,
    startOfDay("2026-12-10", "America/New_York").toISOString(),
  );
});

test("exclude leaves rooms out of the new house; empty lists leave nothing out (R1, R5, R7)", async () => {
  const base = {
    name: "Casa",
    timezone: "Europe/Bucharest",
    templateId: "house",
  };

  const created = await create({
    ...base,
    exclude: { rooms: ["bedroom-2"] },
  });
  assert.equal(created.status, 201);
  const rooms = (await call("GET", `${created.location}/rooms`)).body;
  const chores = (await call("GET", `${created.location}/chores`)).body;
  assert.equal(rooms.length, 10);
  assert.ok(!rooms.some((room) => room.id === "bedroom-2"));
  assert.ok(!chores.some((chore) => chore.room.id === "bedroom-2"));
  assert.equal(
    rooms.reduce((sum, room) => sum + room.choreCount, 0),
    chores.length,
  );

  const whole = await create({
    ...base,
    exclude: { rooms: [], appliances: [], chores: [] },
  });
  assert.equal(whole.status, 201);
  assert.equal((await call("GET", `${whole.location}/rooms`)).body.length, 11);
  assert.equal((await call("GET", `${whole.location}/chores`)).body.length, 85);
});

test("a bad exclude answers 400 on the field and writes nothing (R6)", async () => {
  const valid = { name: "Casa", timezone: "UTC", templateId: "studio" };
  const linked = (await call("GET", "/api/me")).body.householdIds;
  for (const exclude of [
    { rooms: ["attic"] },
    { appliances: [{ roomId: "kitchen", type: "washing-machine" }] },
    { appliances: [{ roomId: "kitchen", type: 5 }] },
    { appliances: ["kitchen/fridge"] },
    { chores: ["kitchen--nope"] },
    "kitchen",
    null,
    [],
    { rooms: "kitchen" },
    { rooms: [7] },
    { chores: Array.from({ length: 201 }, () => "kitchen--x") },
    { rooms: ["x".repeat(5000)] },
  ]) {
    const { status, body } = await create({ ...valid, exclude });
    assert.equal(status, 400, JSON.stringify(exclude).slice(0, 60));
    assert.deepEqual(Object.keys(body.fields), ["exclude"]);
  }
  const studio = await create(valid);
  const rooms = (await call("GET", `${studio.location}/rooms`)).body.map(
    (room) => room.id,
  );
  linked.push(studio.body.id);
  const every = await create({ ...valid, exclude: { rooms } });
  assert.equal(every.status, 400);
  assert.deepEqual(Object.keys(every.body.fields), ["exclude"]);
  assert.deepEqual((await call("GET", "/api/me")).body.householdIds, linked);
});
