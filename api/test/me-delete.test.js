import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { createUserStore } from "../src/db/users.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const UNDO_MEMBER = "delete-undo-b";
const NOBODY = "delete-nobody";
const BUCKET = `${PID}.appspot.com`;
const DONE_AT = new Date("2026-12-08T10:00:00Z");
const BEFORE = new Date("2026-12-01T10:00:00Z");
const NEXT_DUE = new Date("2026-12-15T10:00:00Z");

const servers = [];
const tokens = {};

const db = () => getDb(PID);
const householdRef = (id) => db().collection("households").doc(id);
const userRef = (uid) => db().collection("users").doc(uid);

// An app on a free port; `options` replace createApp's defaults (stores, now).
async function startApp(options = {}) {
  const server = createApp({
    logRequests: false,
    firebaseProjectId: PID,
    storageBucket: BUCKET,
    ...options,
  }).listen(0); // port 0: the system picks a free port
  servers.push(server);
  await once(server, "listening");
  return `http://localhost:${server.address().port}`;
}

let url;

before(async () => {
  for (const uid of [UNDO_MEMBER]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  url = await startApp();
});

after(async () => {
  servers.forEach((server) => server.close());
  await closeDb();
});

const call = async (base, method, path, uid) => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${tokens[uid]}` },
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

// A household document with the given members, the first one the owner.
const householdDoc = (id, memberIds) => ({
  name: id,
  timezone: "Europe/Bucharest",
  ownerId: memberIds[0],
  members: Object.fromEntries(
    memberIds.map((uid, index) => [
      uid,
      { name: uid, role: index === 0 ? "owner" : "member" },
    ]),
  ),
  memberIds,
});

const chore = (assignee) => ({
  title: "Wipe the counter",
  room: { id: "kitchen", name: "Kitchen" },
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 7 },
  minutes: 15,
  effort: 2,
  importance: 2,
  notify: "digest",
  assignee,
  lastDoneAt: DONE_AT,
  nextDueAt: NEXT_DUE,
});

const completion = (by, extra = {}) => ({
  chore: { id: "wipe", title: "Wipe the counter" },
  room: { id: "kitchen", name: "Kitchen" },
  by,
  status: "done",
  doneAt: DONE_AT,
  minutes: 15,
  previous: { lastDoneAt: BEFORE, nextDueAt: DONE_AT },
  applied: { lastDoneAt: DONE_AT, nextDueAt: NEXT_DUE },
  ...extra,
});

test("deleteProfile and deleteAuthUser resolve for a uid with no profile and no Auth user", async () => {
  const userStore = createUserStore(PID);
  await userStore.deleteProfile(NOBODY);
  await userStore.deleteAuthUser(NOBODY);
  assert.equal((await userRef(NOBODY).get()).exists, false);
});

test("DELETE /completions/:id of an anonymized completion restores the chore and leaves the stats alone", async () => {
  const id = "delete-undo-a";
  const ref = householdRef(id);
  const completionId = "wipe--2026-12-08";
  await ref.set(householdDoc(id, [UNDO_MEMBER]));
  await ref.collection("chores").doc("wipe").set(chore(null));
  await ref
    .collection("completions")
    .doc(completionId)
    .set(completion({ uid: null, name: null }));
  await ref
    .collection("stats")
    .doc("2026-12")
    .set({ minutes: { [UNDO_MEMBER]: 30 } });

  const response = await call(
    url,
    "DELETE",
    `/api/households/${id}/chores/wipe/completions/${completionId}`,
    UNDO_MEMBER,
  );

  assert.equal(response.status, 204);
  assert.equal(
    (await ref.collection("completions").doc(completionId).get()).exists,
    false,
  );
  const stored = (await ref.collection("chores").doc("wipe").get()).data();
  assert.deepEqual(stored.lastDoneAt.toDate(), BEFORE);
  assert.deepEqual(stored.nextDueAt.toDate(), DONE_AT);
  assert.deepEqual(
    (await ref.collection("stats").doc("2026-12").get()).data(),
    { minutes: { [UNDO_MEMBER]: 30 } },
  );
});
