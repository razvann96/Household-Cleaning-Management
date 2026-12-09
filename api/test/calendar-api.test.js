import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { addDays, startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const MEMBER = "calendar-api-member";
const OUTSIDER = "calendar-api-outsider";
const HOUSEHOLD = "calendar-api-home";
// Saturday 5 December 00:30 in Bucharest, while UTC is still Friday the 4th: a UTC bug fails.
const NOW = new Date("2026-12-04T22:30:00Z");
const ZONE = "Europe/Bucharest";
const TODAY = "2026-12-05";
const PATH = `/api/households/${HOUSEHOLD}/calendar`;

let server;
let baseUrl;
const tokens = {};

const db = () => getDb(PID);
const day = (offset) => addDays(TODAY, offset);
const KITCHEN = { id: "kitchen", name: "Kitchen" };

const weekly = {
  title: "Mop the floor",
  room: KITCHEN,
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 7 },
  minutes: 20,
  effort: 2,
  importance: 3,
  notify: "digest",
  assignee: MEMBER,
  nextDueAt: startOfDay(day(1), ZONE),
  lastDoneAt: null,
};

const completion = (doneAt) => ({
  chore: { id: "weekly", title: "Mop the floor" },
  room: KITCHEN,
  by: { uid: MEMBER, name: "Member" },
  status: "done",
  doneAt,
  minutes: 20,
});

async function seed() {
  const ref = db().collection("households").doc(HOUSEHOLD);
  await db().recursiveDelete(ref);
  await ref.set({
    name: HOUSEHOLD,
    timezone: ZONE,
    ownerId: MEMBER,
    members: { [MEMBER]: { name: "Member", role: "owner" } },
    memberIds: [MEMBER],
  });
  await ref.collection("chores").doc("weekly").set(weekly);
  // Yesterday (the 4th) in Bucharest is 22:00 UTC on the 3rd to 22:00 UTC on the 4th.
  await ref
    .collection("completions")
    .doc(`weekly--${day(-1)}`)
    .set(completion(new Date("2026-12-04T21:30:00Z")));
  await ref
    .collection("completions")
    .doc(`weekly--${day(-10)}`)
    .set(completion(startOfDay(day(-10), ZONE)));
}

before(async () => {
  for (const uid of [MEMBER, OUTSIDER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  await seed();
  server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await closeDb();
});

async function getCalendar(uid, query) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  const response = await fetch(`${baseUrl}${PATH}?${query}`, { headers });
  return { status: response.status, body: await response.json() };
}

test("GET /calendar gives a member the range, the household's today and the chores' due days (R1, R3)", async () => {
  const { status, body } = await getCalendar(
    MEMBER,
    `from=${day(-6)}&to=${day(15)}`,
  );

  assert.equal(status, 200);
  assert.equal(body.from, day(-6));
  assert.equal(body.to, day(15));
  assert.equal(body.timezone, ZONE);
  assert.equal(body.today, TODAY);
  assert.deepEqual(body.due[0], {
    day: day(1),
    id: "weekly",
    title: "Mop the floor",
    room: KITCHEN,
    assignee: MEMBER,
    minutes: 20,
    importance: 3,
  });
  assert.deepEqual(
    body.due.map(({ day: due }) => due),
    [day(1), day(8), day(15)],
  );
});

test("GET /calendar answers 400 with fields for a bad day, a reversed or too long range and a repeated parameter (R2)", async () => {
  const cases = [
    ["from=2026-02-30&to=2026-03-01", "from"],
    [`from=${day(3)}&to=${day(2)}`, "to"],
    [`from=${TODAY}&to=${day(42)}`, "to"],
    [`from=${TODAY}&from=${day(1)}&to=${day(2)}`, "from"],
  ];
  for (const [query, field] of cases) {
    const { status, body } = await getCalendar(MEMBER, query);
    assert.equal(status, 400, query);
    assert.equal(body.error, "Invalid query");
    assert.ok(body.fields[field], `${query} names ${field}`);
  }
});

test("GET /calendar refuses days outside the window, so far years answer instead of hanging (R2, SEC-9)", async () => {
  const far = await getCalendar(MEMBER, "from=9999-12-01&to=9999-12-31");
  assert.equal(far.status, 400);
  assert.ok(far.body.fields.to);

  const early = await getCalendar(MEMBER, "from=0000-01-01&to=0000-01-02");
  assert.equal(early.status, 400);
  assert.ok(early.body.fields.from);
});

test("GET /calendar lists the completions of the range's past days with their local day (R8)", async () => {
  const { status, body } = await getCalendar(
    MEMBER,
    `from=${day(-6)}&to=${TODAY}`,
  );

  assert.equal(status, 200);
  assert.deepEqual(
    body.done.map(({ id, day: doneDay }) => [id, doneDay]),
    [[`weekly--${day(-1)}`, day(-1)]],
  );
  const [record] = body.done;
  for (const field of ["chore", "room", "by", "status", "doneAt", "minutes"]) {
    assert.ok(record[field] !== undefined, `done has ${field}`);
  }
});

test("GET /calendar answers 403 to an outsider and 401 without a token (R9)", async () => {
  const query = `from=${TODAY}&to=${day(6)}`;
  assert.equal((await getCalendar(OUTSIDER, query)).status, 403);
  assert.equal((await getCalendar(null, query)).status, 401);
});
