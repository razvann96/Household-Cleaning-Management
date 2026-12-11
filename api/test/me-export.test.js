import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const A = "export-a";
const B = "export-b";
const C = "export-c";
const NONE = "export-none";
const HOME = "export-home";
const OTHER = "export-other";
const NOW = new Date("2026-12-09T10:00:00Z");

const servers = [];
let url;
let noReadsUrl;
const tokens = {};

const db = () => getDb(PID);

// A stored chore assigned to `assignee` (null: the shared pool).
const chore = (title, assignee) => ({
  title,
  room: { id: "kitchen", name: "Kitchen" },
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 14 },
  minutes: 20,
  effort: 2,
  importance: 2,
  notify: "digest",
  assignee,
  nextDueAt: new Date("2026-12-12T10:00:00Z"),
  lastDoneAt: null,
});

// A stored completion by `uid`, with the internal fields the API never returns.
const completion = (uid, doneAt) => ({
  chore: { id: `chore-${uid}`, title: `chore-${uid}` },
  room: { id: "kitchen", name: "Kitchen" },
  by: { uid, name: uid === B ? "Bianca Exportescu" : "Andrei" },
  status: "done",
  doneAt,
  minutes: 10,
  previous: { lastDoneAt: null, nextDueAt: null },
  applied: { lastDoneAt: doneAt },
});

const invite = (uid, name) => ({
  householdId: HOME,
  tokenHash: `hash-${uid}`,
  createdBy: { uid, name },
  createdAt: new Date("2026-12-01T10:00:00Z"),
  expiresAt: new Date("2026-12-08T10:00:00Z"),
});

// Idempotent fixture: every document is written with set.
async function seed() {
  const batch = db().batch();
  const users = db().collection("users");
  batch.set(users.doc(A), {
    displayName: "Andrei",
    email: `${A}@example.com`,
    locale: "ro",
    householdIds: [HOME],
    timeBudget: {
      mon: 30,
      tue: 20,
      wed: 30,
      thu: 20,
      fri: 10,
      sat: 90,
      sun: 0,
    },
    digestTime: "08:00",
    away: { from: "2026-12-20", to: "2026-12-27" },
    theme: { palette: "sage", mode: "dark" },
    createdAt: new Date("2026-11-01T10:00:00Z"),
  });
  for (const uid of [B, C]) {
    batch.set(users.doc(uid), {
      displayName: uid === B ? "Bianca Exportescu" : "Cosmin",
      email: `${uid}@example.com`,
      locale: "ro",
      householdIds: ["export-missing", OTHER],
      createdAt: new Date("2026-11-01T10:00:00Z"),
    });
  }
  const home = db().collection("households").doc(HOME);
  batch.set(home, {
    name: "Export home",
    timezone: "Europe/Bucharest",
    ownerId: A,
    members: {
      [A]: { name: "Andrei", role: "owner" },
      [B]: { name: "Bianca Exportescu", role: "member" },
    },
    memberIds: [A, B],
  });
  batch.set(home.collection("chores").doc("own"), chore("Own chore", A));
  batch.set(home.collection("chores").doc("theirs"), chore("Their chore", B));
  batch.set(home.collection("chores").doc("pool"), chore("Pool chore", null));
  batch.set(home.collection("completions").doc("by-a"), {
    ...completion(A, new Date("2026-12-07T10:00:00Z")),
    photo: {
      path: "photos/by-a.jpg",
      contentType: "image/jpeg",
      size: 1234,
      uploadedAt: new Date("2026-12-07T10:05:00Z"),
    },
  });
  batch.set(
    home.collection("completions").doc("by-b"),
    completion(B, new Date("2026-12-08T10:00:00Z")),
  );
  batch.set(home.collection("stats").doc("2026-12"), {
    minutes: { [A]: 30, [B]: 20 },
  });
  batch.set(
    db().collection("invites").doc("export-invite-a"),
    invite(A, "Andrei"),
  );
  batch.set(
    db().collection("invites").doc("export-invite-b"),
    invite(B, "Bianca Exportescu"),
  );
  batch.set(db().collection("households").doc(OTHER), {
    name: "Other home",
    timezone: "Europe/Bucharest",
    ownerId: B,
    members: { [B]: { name: "Bianca Exportescu", role: "owner" } },
    memberIds: [B],
  });
  batch.delete(db().collection("households").doc("export-missing"));
  batch.delete(users.doc(NONE));
  await batch.commit();
}

async function listen(app) {
  const server = app.listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  servers.push(server);
  return `http://localhost:${server.address().port}/api/me/export`;
}

before(async () => {
  for (const uid of [A, B, C, NONE]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  await seed();
  url = await listen(
    createApp({ logRequests: false, firebaseProjectId: PID, now: () => NOW }),
  );
  // Stores without methods: any read beyond the profile throws and answers 500 (R4).
  noReadsUrl = await listen(
    createApp({
      logRequests: false,
      firebaseProjectId: PID,
      now: () => NOW,
      householdStore: {},
      inviteStore: {},
    }),
  );
});

after(async () => {
  for (const server of servers) {
    server.close();
  }
  await closeDb();
});

async function exportAs(uid, target = url) {
  const response = await fetch(target, {
    headers: uid ? { Authorization: `Bearer ${tokens[uid]}` } : {},
  });
  const text = await response.text();
  return { response, text, body: JSON.parse(text) };
}

test("GET /api/me/export answers the caller's data as a JSON download (R1)", async () => {
  const { response, body } = await exportAs(A);

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-disposition"),
    // Express quotes the name only when it needs quoting.
    /^attachment; filename="?household-cleaning-export-2026-12-09\.json"?$/,
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(body.exportedAt, NOW.toISOString());
  assert.equal(body.profile.id, A);
  assert.deepEqual(body.profile.householdIds, [HOME]);
  assert.ok(body.profile.timeBudget);
  assert.equal(body.profile.digestTime, "08:00");
  assert.ok(body.profile.away);
  assert.deepEqual(body.profile.theme, { palette: "sage", mode: "dark" });
  assert.deepEqual(
    body.households.map(({ id, name, timezone, role }) => ({
      id,
      name,
      timezone,
      role,
    })),
    [
      {
        id: HOME,
        name: "Export home",
        timezone: "Europe/Bucharest",
        role: "owner",
      },
    ],
  );
});

test("GET /api/me/export holds only the caller's chores, completions, minutes and invites (R2)", async () => {
  const { text, body } = await exportAs(A);
  const [entry] = body.households;

  assert.deepEqual(
    entry.chores.map(({ id, assignee }) => ({ id, assignee })),
    [{ id: "own", assignee: A }],
  );
  assert.deepEqual(
    entry.completions.map(({ id, by }) => ({ id, uid: by.uid })),
    [{ id: "by-a", uid: A }],
  );
  assert.deepEqual(entry.completions[0].photo, {
    contentType: "image/jpeg",
    size: 1234,
    uploadedAt: "2026-12-07T10:05:00.000Z",
  });
  assert.deepEqual(entry.minutes, [{ month: "2026-12", minutes: 30 }]);
  assert.deepEqual(entry.invites, [
    {
      id: "export-invite-a",
      createdBy: { uid: A, name: "Andrei" },
      createdAt: "2026-12-01T10:00:00.000Z",
      expiresAt: "2026-12-08T10:00:00.000Z",
    },
  ]);
  assert.ok(!text.includes(B), "another member's uid");
  assert.ok(!text.includes("Bianca"), "another member's name");
});

test("GET /api/me/export contains no internal fields (R3)", async () => {
  const { text, body } = await exportAs(A);

  for (const field of [
    "tokenHash",
    "previous",
    "applied",
    "memberIds",
    "photos/",
  ]) {
    assert.ok(!text.includes(field), field);
  }
  assert.ok(!("createdAt" in body.profile));
});

test("GET /api/me/export answers 404 without a profile and reads nothing else (R4)", async () => {
  const { response, body } = await exportAs(NONE, noReadsUrl);

  assert.equal(response.status, 404);
  assert.deepEqual(body, { error: "Profile not found" });
});

test("GET /api/me/export skips a missing household and one that no longer lists the caller (R5)", async () => {
  const { response, body } = await exportAs(C);

  assert.equal(response.status, 200);
  assert.deepEqual(body.households, []);
});

test("GET /api/me/export answers 401 without a token", async () => {
  const { response, body } = await exportAs(null);

  assert.equal(response.status, 401);
  assert.ok(body.error);
});
