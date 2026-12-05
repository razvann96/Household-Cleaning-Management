import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import en from "../src/catalog/names/en.json" with { type: "json" };
import ro from "../src/catalog/names/ro.json" with { type: "json" };
import { createApp } from "../src/app.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "rooms-api-owner";
const MEMBER = "rooms-api-member";
const OUTSIDER = "rooms-api-outsider";
const NOW = new Date("2026-12-05T10:00:00Z");
const ZONE = "Europe/Bucharest";

let server;
let baseUrl;
const tokens = {};

before(async () => {
  for (const uid of [OWNER, MEMBER, OUTSIDER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
  for (const uid of [OWNER, MEMBER, OUTSIDER]) {
    await call("PUT", "/api/me", { uid }); // locale ro
  }
});

after(async () => {
  server.close();
  await closeDb();
});

// text(), not json(): a 204 has no body.
async function call(method, path, { uid = MEMBER, body } = {}) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    location: response.headers.get("location"),
    body: text ? JSON.parse(text) : null,
  };
}

const householdRef = (id) => getDb(PID).collection("households").doc(id);

// A household of OWNER with MEMBER, and the given rooms, chores and completions (records with `id`).
async function seed(id, { rooms = [], chores = [], completions = [] } = {}) {
  const ref = householdRef(id);
  await ref.set({
    name: id,
    timezone: ZONE,
    ownerId: OWNER,
    members: {
      [OWNER]: { name: "Owner", role: "owner" },
      [MEMBER]: { name: "Member", role: "member" },
    },
    memberIds: [OWNER, MEMBER],
  });
  const batch = getDb(PID).batch();
  for (const [name, list] of Object.entries({ rooms, chores, completions })) {
    for (const { id: docId, ...data } of list) {
      batch.set(ref.collection(name).doc(docId), data);
    }
  }
  await batch.commit();
  return `/api/households/${id}`;
}

const room = (id, name = id) => ({
  id,
  name,
  type: "bathroom",
  appliances: [],
  choreCount: 1,
});
const chore = (roomId, roomName, key = "bathroom-wipe-sink") => ({
  id: `${roomId}--${key}`,
  title: key,
  room: { id: roomId, name: roomName },
  recurrence: { type: "elastic", everyDays: 3 },
  nextDueAt: startOfDay("2026-12-05", ZONE),
  lastDoneAt: null,
});
const keyOf = (choreId) => choreId.split("--")[1];
const choresOf = async (path, roomId) =>
  (await call("GET", `${path}/chores?roomId=${roomId}`)).body;
const day = (offset) => startOfDay(addDays("2026-12-05", offset), ZONE);

test("POST /api/households/:householdId/rooms by a member adds a room with its type's chores", async () => {
  const path = await seed("rooms-api-create");

  const created = await call("POST", `${path}/rooms`, {
    body: { type: "kitchen", locale: "en" },
  });

  assert.equal(created.status, 201);
  const { id } = created.body;
  assert.equal(created.location, `${path}/rooms/${id}`);
  const chores = await choresOf(path, id);
  assert.deepEqual(created.body, {
    id,
    name: "Kitchen",
    type: "kitchen",
    appliances: [],
    choreCount: chores.length,
  });
  assert.deepEqual((await call("GET", created.location)).body, created.body);
  const kitchenKeys = catalog.chores
    .filter((item) => item.roomType === "kitchen")
    .map((item) => item.id);
  assert.deepEqual(
    chores.map(({ id: choreId }) => keyOf(choreId)).sort(),
    [...kitchenKeys].sort(),
  );
  for (const item of chores) {
    assert.deepEqual(item.room, { id, name: "Kitchen" });
    assert.equal(item.title, en.catalog.chores[keyOf(item.id)]);
    assert.equal(item.lastDoneAt, null);
  }
});

test("a new room takes the given name, the profile's locale and staggers only its own chores", async () => {
  const path = await seed("rooms-api-stagger", {
    rooms: [room("bathroom", "Baie")],
    chores: [chore("bathroom", "Baie")],
  });

  const created = await call("POST", `${path}/rooms`, {
    body: { type: "bathroom", name: "  Baia mare " },
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.name, "Baia mare");
  const due = Object.fromEntries(
    (await choresOf(path, created.body.id)).map((item) => {
      assert.equal(item.title, ro.catalog.chores[keyOf(item.id)]);
      return [keyOf(item.id), item.nextDueAt];
    }),
  );
  // Bathroom: two 3-day chores over 3 days, three 7-day chores over 7 days, one 90-day chore.
  assert.deepEqual(due, {
    "bathroom-disinfect-toilet": day(0).toISOString(),
    "bathroom-wipe-sink": day(1).toISOString(),
    "bathroom-disinfect-shower": day(0).toISOString(),
    "bathroom-mop-floor": day(2).toISOString(),
    "bathroom-wash-towels": day(4).toISOString(),
    "bathroom-descale-shower-head": day(0).toISOString(),
  });
});

test("invalid room data answers 400 naming the field and writes nothing", async () => {
  const path = await seed("rooms-api-invalid", { rooms: [room("bathroom")] });
  const cases = [
    ["POST", "rooms", { type: "garage" }, "type"],
    ["POST", "rooms", { type: "kitchen", name: "" }, "name"],
    ["POST", "rooms", { type: "kitchen", locale: "fr" }, "locale"],
    ["PATCH", "rooms/bathroom", {}, "name"],
  ];
  for (const [method, target, body, field] of cases) {
    const response = await call(method, `${path}/${target}`, { body });
    assert.equal(response.status, 400, `${method} ${JSON.stringify(body)}`);
    assert.deepEqual(Object.keys(response.body.fields), [field]);
  }
  const rooms = (await call("GET", `${path}/rooms`)).body;
  assert.deepEqual(
    rooms.map(({ id, name }) => [id, name]),
    [["bathroom", "bathroom"]],
  );
});

test("POST answers 409 for a 31st room and writes nothing", async () => {
  const rooms = Array.from({ length: 30 }, (_, index) =>
    room(`room-${index + 1}`),
  );
  const path = await seed("rooms-api-full", { rooms });

  const response = await call("POST", `${path}/rooms`, {
    body: { type: "kitchen" },
  });

  assert.equal(response.status, 409);
  assert.ok(response.body.error);
  assert.equal((await call("GET", `${path}/rooms`)).body.length, 30);
  assert.equal((await call("GET", `${path}/chores`)).body.length, 0);
});

test("room writes answer 401, 403, then 404 for an unknown household or room", async () => {
  const path = await seed("rooms-api-access");
  const post = { body: { type: "kitchen" } };

  assert.equal(
    (await call("POST", `${path}/rooms`, { ...post, uid: null })).status,
    401,
  );
  assert.equal(
    (await call("POST", `${path}/rooms`, { ...post, uid: OUTSIDER })).status,
    403,
  );
  assert.equal(
    (await householdRef("rooms-api-access").collection("rooms").get()).size,
    0,
  );
  assert.equal(
    (await call("POST", "/api/households/rooms-api-nope/rooms", post)).status,
    404,
  );
  for (const roomId of ["rooms-api-nope", "a.b"]) {
    const target = `${path}/rooms/${roomId}`;
    const patched = await call("PATCH", target, { body: { name: "X" } });
    assert.equal(patched.status, 404, `PATCH ${roomId}`);
    assert.equal(patched.body.error, "Room not found");
    const deleted = await call("DELETE", target);
    assert.equal(deleted.status, 404, `DELETE ${roomId}`);
  }
});

test("PATCH renames the room and the copy in each of its chores", async () => {
  const path = await seed("rooms-api-rename", {
    rooms: [room("bathroom", "Baie"), room("bathroom-2", "Baie mică")],
    chores: [
      chore("bathroom", "Baie"),
      chore("bathroom", "Baie", "bathroom-mop-floor"),
      chore("bathroom-2", "Baie mică"),
    ],
  });

  const renamed = await call("PATCH", `${path}/rooms/bathroom`, {
    body: { name: " Baia mare ", type: "kitchen" },
  });

  assert.equal(renamed.status, 200);
  assert.deepEqual(renamed.body, { ...room("bathroom", "Baia mare") });
  const chores = (await call("GET", `${path}/chores`)).body;
  const names = Object.fromEntries(
    chores.map((item) => [item.id, item.room.name]),
  );
  assert.deepEqual(names, {
    "bathroom--bathroom-wipe-sink": "Baia mare",
    "bathroom--bathroom-mop-floor": "Baia mare",
    "bathroom-2--bathroom-wipe-sink": "Baie mică",
  });
});

test("DELETE of a room without chores answers 204, whatever its stored choreCount", async () => {
  const path = await seed("rooms-api-delete", {
    rooms: [{ ...room("bathroom"), choreCount: 3 }],
  });

  const deleted = await call("DELETE", `${path}/rooms/bathroom`);

  assert.equal(deleted.status, 204);
  assert.equal((await call("GET", `${path}/rooms/bathroom`)).status, 404);
});

test("DELETE of a room with chores answers 409; with ?cascade=true it deletes them and keeps completions", async () => {
  const id = "rooms-api-cascade";
  const path = await seed(id, {
    rooms: [room("bathroom", "Baie"), room("bathroom-2", "Baie mică")],
    chores: [chore("bathroom", "Baie"), chore("bathroom-2", "Baie mică")],
    completions: [
      {
        id: "done-1",
        choreId: "bathroom--bathroom-wipe-sink",
        room: { id: "bathroom", name: "Baie" },
      },
    ],
  });
  const target = `${path}/rooms/bathroom`;

  for (const query of ["", "?cascade=yes", "?cascade=true&cascade=true"]) {
    const refused = await call("DELETE", `${target}${query}`);
    assert.equal(refused.status, 409, query);
    assert.ok(refused.body.error);
  }
  assert.equal((await call("GET", target)).status, 200);
  assert.equal((await choresOf(path, "bathroom")).length, 1);

  const deleted = await call("DELETE", `${target}?cascade=true`);

  assert.equal(deleted.status, 204);
  assert.equal((await call("GET", target)).status, 404);
  const left = (await call("GET", `${path}/chores`)).body;
  assert.deepEqual(
    left.map((item) => item.id),
    ["bathroom-2--bathroom-wipe-sink"],
  );
  const completions = await householdRef(id).collection("completions").get();
  assert.equal(completions.size, 1);
});
