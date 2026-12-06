import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import en from "../src/catalog/names/en.json" with { type: "json" };
import ro from "../src/catalog/names/ro.json" with { type: "json" };
import { createApp } from "../src/app.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "appliances-api-owner";
const MEMBER = "appliances-api-member";
const OUTSIDER = "appliances-api-outsider";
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

const day = (offset) => startOfDay(addDays("2026-12-05", offset), ZONE);
const FRIDGE = { type: "fridge", name: "Frigider" };
const OVEN = { type: "oven", name: "Cuptor" };
const kitchen = (id, appliances = [], choreCount = 0) => ({
  id,
  name: id,
  type: "kitchen",
  appliances,
  choreCount,
});
// A chore of the room, or of an appliance in it; 30-day, due in 5 days.
const chore = (roomId, key, appliance = null) => ({
  id: `${roomId}--${key}`,
  title: key,
  room: { id: roomId, name: roomId },
  appliance,
  recurrence: { type: "elastic", everyDays: 30 },
  nextDueAt: day(5),
  lastDoneAt: null,
});
const keyOf = (choreId) => choreId.split("--")[1];
const choresOf = async (path, roomId) =>
  (await call("GET", `${path}/chores?roomId=${roomId}`)).body;
const roomOf = async (path, roomId) =>
  (await call("GET", `${path}/rooms/${roomId}`)).body;

test("POST …/appliances by a member adds the appliance with its catalog chores", async () => {
  const path = await seed("appliances-api-create", {
    rooms: [kitchen("kitchen", [], 1)],
    chores: [chore("kitchen", "kitchen-wipe-cabinets")],
  });

  const created = await call("POST", `${path}/rooms/kitchen/appliances`, {
    body: { type: "fridge", locale: "en" },
  });

  assert.equal(created.status, 201);
  assert.equal(created.location, `${path}/rooms/kitchen/appliances/fridge`);
  const chores = await choresOf(path, "kitchen");
  assert.deepEqual(created.body, {
    ...kitchen("kitchen", [{ type: "fridge", name: "Fridge" }]),
    choreCount: chores.length,
  });
  assert.deepEqual(await roomOf(path, "kitchen"), created.body);
  const fridgeChores = chores.filter((item) => item.appliance !== null);
  assert.deepEqual(fridgeChores.map((item) => item.id).sort(), [
    "kitchen--fridge-disinfect-seals",
    "kitchen--fridge-wipe-shelves",
  ]);
  for (const item of fridgeChores) {
    assert.deepEqual(item.appliance, { type: "fridge", name: "Fridge" });
    assert.deepEqual(item.room, { id: "kitchen", name: "kitchen" });
    assert.equal(item.title, en.catalog.chores[keyOf(item.id)]);
    assert.equal(item.lastDoneAt, null);
  }
});

test("a new appliance takes the given name, the profile's locale and staggers only its own chores", async () => {
  const path = await seed("appliances-api-stagger", {
    rooms: [kitchen("kitchen", [], 1)],
    chores: [chore("kitchen", "kitchen-wipe-cabinets")],
  });

  const created = await call("POST", `${path}/rooms/kitchen/appliances`, {
    body: { type: "fridge", name: "  Frigider mic " },
  });

  assert.equal(created.status, 201);
  assert.deepEqual(created.body.appliances, [
    { type: "fridge", name: "Frigider mic" },
  ]);
  const due = Object.fromEntries(
    (await choresOf(path, "kitchen")).map((item) => {
      if (item.appliance) {
        assert.equal(item.title, ro.catalog.chores[keyOf(item.id)]);
        assert.equal(item.appliance.name, "Frigider mic");
      }
      return [keyOf(item.id), item.nextDueAt];
    }),
  );
  // The 30-day fridge chore is alone in its group among the new chores, so it is due today;
  // the seeded 30-day room chore keeps its day.
  assert.deepEqual(due, {
    "kitchen-wipe-cabinets": day(5).toISOString(),
    "fridge-wipe-shelves": day(0).toISOString(),
    "fridge-disinfect-seals": day(0).toISOString(),
  });
});

test("POST of an appliance type the room already has answers 409 and writes nothing", async () => {
  const path = await seed("appliances-api-exists", {
    rooms: [kitchen("kitchen", [FRIDGE], 1)],
    chores: [chore("kitchen", "fridge-wipe-shelves", FRIDGE)],
  });
  const before = await roomOf(path, "kitchen");

  const response = await call("POST", `${path}/rooms/kitchen/appliances`, {
    body: { type: "fridge" },
  });

  assert.equal(response.status, 409);
  assert.ok(response.body.error);
  assert.deepEqual(await roomOf(path, "kitchen"), before);
  assert.equal((await choresOf(path, "kitchen")).length, 1);
});

test("PATCH renames the appliance and the copy in its chores of this room only", async () => {
  const path = await seed("appliances-api-rename", {
    rooms: [kitchen("kitchen", [FRIDGE, OVEN]), kitchen("kitchen-2", [FRIDGE])],
    chores: [
      chore("kitchen", "kitchen-wipe-cabinets"),
      chore("kitchen", "fridge-wipe-shelves", FRIDGE),
      chore("kitchen", "fridge-disinfect-seals", FRIDGE),
      chore("kitchen-2", "fridge-wipe-shelves", FRIDGE),
    ],
  });

  const renamed = await call(
    "PATCH",
    `${path}/rooms/kitchen/appliances/fridge`,
    {
      body: { name: " Frigider nou " },
    },
  );

  assert.equal(renamed.status, 200);
  assert.deepEqual(
    renamed.body,
    kitchen("kitchen", [{ type: "fridge", name: "Frigider nou" }, OVEN], 3),
  );
  const chores = (await call("GET", `${path}/chores`)).body;
  assert.deepEqual(
    Object.fromEntries(chores.map((item) => [item.id, item.appliance?.name])),
    {
      "kitchen--kitchen-wipe-cabinets": undefined,
      "kitchen--fridge-wipe-shelves": "Frigider nou",
      "kitchen--fridge-disinfect-seals": "Frigider nou",
      "kitchen-2--fridge-wipe-shelves": "Frigider",
    },
  );
});

test("DELETE of an appliance without chores answers 204, whatever the stored choreCount", async () => {
  const path = await seed("appliances-api-delete", {
    rooms: [kitchen("kitchen", [OVEN], 5)],
    chores: [chore("kitchen", "kitchen-wipe-cabinets")],
  });

  const deleted = await call("DELETE", `${path}/rooms/kitchen/appliances/oven`);

  assert.equal(deleted.status, 204);
  assert.deepEqual(await roomOf(path, "kitchen"), kitchen("kitchen", [], 1));
});

test("DELETE of an appliance with chores answers 409; with ?cascade=true it deletes them and keeps completions", async () => {
  const id = "appliances-api-cascade";
  const path = await seed(id, {
    rooms: [
      kitchen("kitchen", [FRIDGE, OVEN], 3),
      kitchen("kitchen-2", [FRIDGE], 1),
    ],
    chores: [
      chore("kitchen", "kitchen-wipe-cabinets"),
      chore("kitchen", "fridge-wipe-shelves", FRIDGE),
      chore("kitchen", "fridge-disinfect-seals", FRIDGE),
      chore("kitchen-2", "fridge-wipe-shelves", FRIDGE),
    ],
    completions: [
      {
        id: "done-1",
        choreId: "kitchen--fridge-wipe-shelves",
        appliance: FRIDGE,
      },
    ],
  });
  const target = `${path}/rooms/kitchen/appliances/fridge`;
  const before = await roomOf(path, "kitchen");

  for (const query of ["", "?cascade=yes", "?cascade=true&cascade=true"]) {
    const refused = await call("DELETE", `${target}${query}`);
    assert.equal(refused.status, 409, query);
    assert.ok(refused.body.error);
  }
  assert.deepEqual(await roomOf(path, "kitchen"), before);
  assert.equal((await choresOf(path, "kitchen")).length, 3);

  const deleted = await call("DELETE", `${target}?cascade=true`);

  assert.equal(deleted.status, 204);
  assert.deepEqual(
    await roomOf(path, "kitchen"),
    kitchen("kitchen", [OVEN], 1),
  );
  const left = (await call("GET", `${path}/chores`)).body;
  assert.deepEqual(left.map((item) => item.id).sort(), [
    "kitchen--kitchen-wipe-cabinets",
    "kitchen-2--fridge-wipe-shelves",
  ]);
  const completions = await householdRef(id).collection("completions").get();
  assert.equal(completions.size, 1);
});

test("invalid appliance data answers 400 naming the field and writes nothing", async () => {
  const path = await seed("appliances-api-invalid", {
    rooms: [kitchen("kitchen", [FRIDGE])],
  });
  const cases = [
    ["POST", "appliances", { type: "robot" }, "type"],
    ["POST", "appliances", { type: "oven", name: "" }, "name"],
    ["POST", "appliances", { type: "oven", locale: "fr" }, "locale"],
    ["PATCH", "appliances/fridge", {}, "name"],
  ];
  for (const [method, target, body, field] of cases) {
    const response = await call(method, `${path}/rooms/kitchen/${target}`, {
      body,
    });
    assert.equal(response.status, 400, `${method} ${JSON.stringify(body)}`);
    assert.deepEqual(Object.keys(response.body.fields), [field]);
  }
  assert.deepEqual(await roomOf(path, "kitchen"), kitchen("kitchen", [FRIDGE]));
  assert.equal((await call("GET", `${path}/chores`)).body.length, 0);
});

test("appliance writes answer 401, 403, then 404 for an unknown household, room or appliance", async () => {
  const path = await seed("appliances-api-access", {
    rooms: [kitchen("kitchen")],
  });
  const appliances = `${path}/rooms/kitchen/appliances`;
  const post = { body: { type: "fridge" } };

  assert.equal(
    (await call("POST", appliances, { ...post, uid: null })).status,
    401,
  );
  assert.equal(
    (await call("POST", appliances, { ...post, uid: OUTSIDER })).status,
    403,
  );
  assert.deepEqual(await roomOf(path, "kitchen"), kitchen("kitchen"));
  assert.equal((await call("GET", `${path}/chores`)).body.length, 0);
  assert.equal(
    (
      await call(
        "POST",
        "/api/households/appliances-api-nope/rooms/kitchen/appliances",
        post,
      )
    ).status,
    404,
  );

  const unknownRoom = `${path}/rooms/appliances-api-nope/appliances`;
  const notFound = [
    ["POST", unknownRoom, post.body, "Room not found"],
    ["PATCH", `${unknownRoom}/fridge`, { name: "X" }, "Room not found"],
    ["DELETE", `${unknownRoom}/fridge`, undefined, "Room not found"],
    // The room has no fridge.
    ["PATCH", `${appliances}/fridge`, { name: "X" }, "Appliance not found"],
    ["DELETE", `${appliances}/fridge`, undefined, "Appliance not found"],
    // Not a catalog type: 404 before the body is validated.
    ["PATCH", `${appliances}/robot`, {}, "Appliance not found"],
    ["DELETE", `${appliances}/robot`, undefined, "Appliance not found"],
  ];
  for (const [method, target, body, error] of notFound) {
    const response = await call(method, target, { body });
    assert.equal(response.status, 404, `${method} ${target}`);
    assert.equal(response.body.error, error, `${method} ${target}`);
  }
});

test("a re-added appliance never overwrites its catalog chore moved to another room; the new one gets an auto-ID", async () => {
  const id = "appliances-api-moved";
  const moved = {
    ...chore("kitchen", "fridge-wipe-shelves"),
    room: { id: "bathroom", name: "bathroom" },
    lastDoneAt: day(-3),
  };
  const path = await seed(id, {
    rooms: [kitchen("kitchen"), kitchen("bathroom", [], 1)],
    chores: [moved],
  });
  const stored = async () =>
    (
      await householdRef(id)
        .collection("chores")
        .doc("kitchen--fridge-wipe-shelves")
        .get()
    ).data();
  const before = await stored();

  const created = await call("POST", `${path}/rooms/kitchen/appliances`, {
    body: { type: "fridge" },
  });

  assert.equal(created.status, 201);
  assert.deepEqual(await stored(), before);
  const chores = await choresOf(path, "kitchen");
  assert.equal(chores.length, 2);
  const [autoId] = chores
    .map((item) => item.id)
    .filter((choreId) => !choreId.startsWith("kitchen--"));
  assert.ok(autoId);
  assert.deepEqual(
    chores.map((item) => item.id).sort(),
    [autoId, "kitchen--fridge-disinfect-seals"].sort(),
  );
  assert.equal(
    chores.find((item) => item.id === autoId).title,
    ro.catalog.chores["fridge-wipe-shelves"],
  );
  assert.equal((await roomOf(path, "kitchen")).choreCount, chores.length);
});
