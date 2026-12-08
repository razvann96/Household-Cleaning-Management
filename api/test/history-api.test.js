import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createApp } from "../src/app.js";
import { addDays } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { createHouseholdStore } from "../src/db/households.js";
import { encodeCursor } from "../src/validation/history.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "history-api-owner";
const MEMBER = "history-api-member";
const OUTSIDER = "history-api-outsider";
const NOW = new Date("2026-12-05T10:00:00Z");
const ZONE = "Europe/Bucharest";

let server;
let baseUrl;
const tokens = {};
// Counts the list reads, so a test can show that an invalid query reads nothing (SEC-9).
let listCalls = 0;

before(async () => {
  for (const uid of [OWNER, MEMBER, OUTSIDER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  const store = createHouseholdStore(PID);
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
    householdStore: {
      ...store,
      listCompletions: (...args) => {
        listCalls += 1;
        return store.listCompletions(...args);
      },
    },
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await closeDb();
});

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

// A stored completion of chore `choreId` on `day`, with the internal fields the API never returns.
const completion = ({
  choreId = "wipe",
  day = "2026-12-01",
  doneAt = new Date(`${day}T10:00:00Z`),
  roomId = "kitchen",
  uid = MEMBER,
} = {}) => ({
  id: `${choreId}--${day}`,
  chore: { id: choreId, title: choreId },
  room: { id: roomId, name: roomId },
  by: { uid, name: uid },
  status: "done",
  doneAt,
  minutes: 10,
  previous: { lastDoneAt: null, nextDueAt: null },
  applied: { lastDoneAt: doneAt },
});

// A household of OWNER with MEMBER, a kitchen chore and the given completions; returns its path.
async function seed(id, completions = []) {
  const ref = householdRef(id);
  await getDb(PID).recursiveDelete(ref);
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
  await ref
    .collection("chores")
    .doc("wipe")
    .set({
      title: "Wipe the counter",
      room: { id: "kitchen", name: "Kitchen" },
      appliance: null,
      action: null,
      recurrence: { type: "elastic", everyDays: 14 },
      minutes: 20,
      effort: 2,
      importance: 2,
      notify: "digest",
      assignee: null,
      nextDueAt: new Date("2026-12-05T10:00:00Z"),
      lastDoneAt: null,
    });
  const batch = getDb(PID).batch();
  for (const { id: docId, ...data } of completions) {
    batch.set(ref.collection("completions").doc(docId), data);
  }
  await batch.commit();
  return `/api/households/${id}`;
}

test("GET /completions lists completions newest first, ties by ID, without internal fields (R1)", async () => {
  const same = new Date("2026-12-03T08:00:00Z");
  const path = await seed("history-api-order", [
    completion({ choreId: "a", day: "2026-12-03", doneAt: same }),
    completion({ choreId: "b", day: "2026-12-03", doneAt: same }),
    completion({ choreId: "c", day: "2026-12-04" }),
  ]);

  const { status, body } = await call("GET", `${path}/completions`);

  assert.equal(status, 200);
  assert.deepEqual(
    body.completions.map(({ id }) => id),
    ["c--2026-12-04", "b--2026-12-03", "a--2026-12-03"],
  );
  assert.deepEqual(Object.keys(body.completions[0]).sort(), [
    "by",
    "chore",
    "doneAt",
    "id",
    "minutes",
    "room",
    "status",
  ]);
  assert.equal(body.next, null);
});

test("GET /completions pages with limit and after, without repeats or gaps (R2)", async () => {
  // 25 completions, one per day; days 0-4 share one instant, so the tie-break crosses the page edge.
  const same = new Date("2026-11-01T12:00:00Z");
  const completions = Array.from({ length: 25 }, (_, n) =>
    completion({
      day: addDays("2026-11-01", n),
      doneAt: n < 5 ? same : new Date(`${addDays("2026-11-01", n)}T12:00:00Z`),
    }),
  );
  const path = await seed("history-api-pages", completions);

  const first = await call("GET", `${path}/completions?limit=20`);
  const second = await call(
    "GET",
    `${path}/completions?limit=20&after=${first.body.next}`,
  );

  assert.equal(first.body.completions.length, 20);
  assert.equal(typeof first.body.next, "string");
  assert.equal(second.status, 200);
  assert.equal(second.body.completions.length, 5);
  assert.equal(second.body.next, null);
  const ids = [...first.body.completions, ...second.body.completions].map(
    ({ id }) => id,
  );
  assert.deepEqual(
    ids,
    completions.map(({ id }) => id).sort((a, b) => (a < b ? 1 : -1)),
  );
});

test("GET /completions?roomId= returns only that room's completions, also for a deleted room (R3)", async () => {
  const path = await seed("history-api-room", [
    completion({ choreId: "wipe", roomId: "kitchen" }),
    completion({ choreId: "mop", roomId: "gone" }), // no room document: deleted (D61)
  ]);

  const { status, body } = await call("GET", `${path}/completions?roomId=gone`);

  assert.equal(status, 200);
  assert.deepEqual(
    body.completions.map(({ id }) => id),
    ["mop--2026-12-01"],
  );
});

test("GET /completions with two filters returns 400 with fields.filter (R3)", async () => {
  const path = await seed("history-api-two-filters");

  const { status, body } = await call(
    "GET",
    `${path}/completions?roomId=kitchen&uid=${MEMBER}`,
  );

  assert.equal(status, 400);
  assert.ok(body.fields.filter);
});

test("GET /completions with an invalid query returns 400 with fields and reads no completion (R4)", async () => {
  const path = await seed("history-api-invalid");
  const valid = encodeCursor({
    doneAt: "2026-12-01T10:00:00.000Z",
    id: "wipe--2026-12-01",
  });
  const cases = [
    ["after", encodeCursor({ doneAt: "2026-12-01", id: "wipe--2026-12-01" })],
    ["after", encodeCursor({ doneAt: "2026-12-01T10:00:00.000Z", id: "x/y" })],
    ["after", `${valid}=`],
    // The last character's unused bits changed: it decodes to the same text but is not canonical.
    ["after", `${valid.slice(0, -1)}${valid.at(-1) === "E" ? "F" : "E"}`],
    ["limit", "0"],
    ["limit", "51"],
    ["limit", "abc"],
    ["roomId", "a%2Fb"],
    ["roomId", "kitchen&roomId=hall"],
  ];
  listCalls = 0;

  for (const [field, value] of cases) {
    const { status, body } = await call(
      "GET",
      `${path}/completions?${field}=${value}`,
    );
    assert.equal(status, 400, `${field}=${value}`);
    assert.ok(body.fields[field], `${field}=${value}`);
  }
  assert.equal(listCalls, 0);
});

test("GET /completions answers 401 without a token, 403 to a non-member and 404 for an unknown household (R5)", async () => {
  const path = await seed("history-api-auth");

  assert.equal(
    (await call("GET", `${path}/completions`, { uid: null })).status,
    401,
  );
  assert.equal(
    (await call("GET", `${path}/completions`, { uid: OUTSIDER })).status,
    403,
  );
  assert.equal(
    (await call("GET", "/api/households/history-api-none/completions")).status,
    404,
  );
});

test("GET on the POST's Location returns the completion; an unknown completion returns 404 (R6)", async () => {
  const path = await seed("history-api-one");
  const created = await call("POST", `${path}/chores/wipe/completions`, {
    body: { status: "done" },
  });

  const found = await call("GET", created.location);
  const missing = await call(
    "GET",
    `${path}/chores/wipe/completions/wipe--2026-01-01`,
  );

  assert.equal(created.status, 201);
  assert.equal(found.status, 200);
  assert.deepEqual(found.body, created.body.completion);
  assert.equal(missing.status, 404);
});

test("firestore.indexes.json has an index with doneAt descending for each filter, and firebase.json references it (R7)", async () => {
  const read = async (name) =>
    JSON.parse(await readFile(new URL(`../../${name}`, import.meta.url)));
  const { indexes } = await read("firestore.indexes.json");
  const firebase = await read("firebase.json");

  assert.equal(firebase.firestore.indexes, "firestore.indexes.json");
  for (const field of ["room.id", "chore.id", "by.uid"]) {
    const found = indexes.find(
      ({ collectionGroup, queryScope, fields }) =>
        collectionGroup === "completions" &&
        queryScope === "COLLECTION" &&
        fields[0].fieldPath === field &&
        fields[1]?.fieldPath === "doneAt" &&
        fields[1].order === "DESCENDING",
    );
    assert.ok(found, field);
  }
});
