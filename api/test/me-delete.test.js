import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import {
  closeDb,
  getAuthClient,
  getBucket,
  getDb,
} from "../src/db/firestore.js";
import { createUserStore } from "../src/db/users.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const STALE = "delete-stale-a";
const SOLE = "delete-sole-a";
const OWNER = "delete-shared-a";
const MEMBER = "delete-shared-b";
const RETRY = "delete-retry-a";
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
  for (const uid of [STALE, SOLE, OWNER, RETRY, UNDO_MEMBER]) {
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

const bucket = () => getBucket(PID, BUCKET);
const photoObject = (householdId, completionId) =>
  bucket().file(`households/${householdId}/completions/${completionId}/photo`);
const exists = async (ref) => (await ref.get()).exists;
const authUserExists = async (uid) => {
  try {
    await getAuthClient(PID).getUser(uid);
    return true;
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      return false;
    }
    throw error;
  }
};
const deleteMe = (base, uid) => call(base, "DELETE", "/api/me", uid);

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

const profile = (householdIds) => ({
  displayName: "Someone",
  email: "someone@example.com",
  locale: "ro",
  householdIds,
});

const invite = (householdId, uid) => ({
  householdId,
  tokenHash: `hash-${householdId}-${uid}`,
  createdBy: { uid, name: uid },
  createdAt: BEFORE,
  expiresAt: NEXT_DUE,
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

// A sole-member household with one record in each subcollection and one photo object.
async function seedSole(uid, id) {
  const ref = householdRef(id);
  await userRef(uid).set(profile([id]));
  await ref.set(householdDoc(id, [uid]));
  await ref.collection("rooms").doc("kitchen").set({ name: "Kitchen" });
  await ref.collection("chores").doc("wipe").set(chore(uid));
  await ref
    .collection("completions")
    .doc("wipe--2026-12-08")
    .set(completion({ uid, name: uid }, { photo: { type: "image/jpeg" } }));
  await ref
    .collection("stats")
    .doc("2026-12")
    .set({ minutes: { [uid]: 15 } });
  await photoObject(id, "wipe--2026-12-08").save(Buffer.from([1, 2, 3]));
  return ref;
}

test("DELETE /api/me with a sign-in older than 5 minutes answers 403 and changes nothing", async () => {
  const id = "delete-stale-h";
  const ref = await seedSole(STALE, id);
  const late = await startApp({
    now: () => new Date(Date.now() + 6 * 60 * 1000),
  });

  const response = await deleteMe(late, STALE);

  assert.equal(response.status, 403);
  assert.deepEqual(response.body, { error: "Recent sign-in required" });
  assert.equal(await exists(userRef(STALE)), true);
  assert.equal(await exists(ref), true);
  assert.equal(await exists(ref.collection("chores").doc("wipe")), true);
  assert.equal(await authUserExists(STALE), true);
});

test("DELETE /api/me of a sole member deletes the household, its objects, the invites, the profile and the Auth user", async () => {
  const id = "delete-sole-h";
  const ref = await seedSole(SOLE, id);
  // Shares the prefix without the slash: must survive (removeHousehold's trailing slash).
  const neighbour = photoObject(`${id}x`, "wipe--2026-12-08");
  await neighbour.save(Buffer.from([4, 5, 6]));
  await userRef(SOLE)
    .collection("pushSubscriptions")
    .doc("device")
    .set({ endpoint: "https://push.example.com/1", keys: {} });
  const inviteRef = db().collection("invites").doc("delete-sole-invite");
  await inviteRef.set(invite(id, SOLE));

  const response = await deleteMe(url, SOLE);

  assert.equal(response.status, 204);
  assert.equal(await exists(ref), false);
  for (const name of ["rooms", "chores", "completions", "stats"]) {
    assert.equal((await ref.collection(name).get()).size, 0, name);
  }
  assert.equal((await photoObject(id, "wipe--2026-12-08").exists())[0], false);
  assert.equal((await neighbour.exists())[0], true);
  assert.equal(await exists(inviteRef), false);
  assert.equal(await exists(userRef(SOLE)), false);
  assert.equal(
    (await userRef(SOLE).collection("pushSubscriptions").get()).size,
    0,
  );
  assert.equal(await authUserExists(SOLE), false);
});

test("DELETE /api/me in a shared household leaves it, anonymizes the completions, removes the minutes and the invites", async () => {
  const id = "delete-shared-h";
  const left = "delete-shared-left";
  const ref = householdRef(id);
  const mine = "wipe--2026-12-08";
  const theirs = "wipe--2026-12-09";
  await userRef(OWNER).set(profile([id]));
  await userRef(MEMBER).set(profile([id]));
  await ref.set(householdDoc(id, [OWNER, MEMBER]));
  await ref.collection("chores").doc("wipe").set(chore(OWNER));
  const myCompletion = completion(
    { uid: OWNER, name: OWNER },
    { photo: { type: "image/jpeg" } },
  );
  await ref.collection("completions").doc(mine).set(myCompletion);
  await ref
    .collection("completions")
    .doc(theirs)
    .set(completion({ uid: MEMBER, name: MEMBER }));
  await ref
    .collection("stats")
    .doc("2026-12")
    .set({ minutes: { [OWNER]: 15, [MEMBER]: 20 } });
  await photoObject(id, mine).save(Buffer.from([1, 2, 3]));
  const invites = db().collection("invites");
  await invites.doc("delete-shared-invite").set(invite(id, OWNER));
  await invites.doc("delete-left-invite").set(invite(left, OWNER));

  const response = await deleteMe(url, OWNER);

  assert.equal(response.status, 204);
  const household = (await ref.get()).data();
  assert.equal(household.ownerId, MEMBER);
  assert.deepEqual(household.memberIds, [MEMBER]);
  assert.equal(household.members[MEMBER].role, "owner");
  assert.equal(household.members[OWNER], undefined);
  assert.equal(
    (await ref.collection("chores").doc("wipe").get()).get("assignee"),
    null,
  );
  const anonymized = (
    await ref.collection("completions").doc(mine).get()
  ).data();
  assert.deepEqual(anonymized.by, { uid: null, name: null });
  assert.deepEqual(anonymized.photo, myCompletion.photo);
  assert.equal(anonymized.minutes, myCompletion.minutes);
  assert.deepEqual(anonymized.doneAt.toDate(), DONE_AT);
  assert.equal((await photoObject(id, mine).exists())[0], true);
  assert.deepEqual(
    (await ref.collection("completions").doc(theirs).get()).get("by"),
    { uid: MEMBER, name: MEMBER },
  );
  assert.deepEqual(
    (await ref.collection("stats").doc("2026-12").get()).data(),
    { minutes: { [MEMBER]: 20 } },
  );
  assert.equal(await exists(invites.doc("delete-shared-invite")), false);
  assert.equal(await exists(invites.doc("delete-left-invite")), false);
  assert.deepEqual((await userRef(MEMBER).get()).get("householdIds"), [id]);
});

test("DELETE /api/me after a failure before the profile finishes the delete on a retry", async () => {
  const id = "delete-retry-h";
  const ref = await seedSole(RETRY, id);
  const realStore = createUserStore(PID);
  let failures = 1;
  const userStore = {
    ...realStore,
    async deleteProfile(uid) {
      if (failures-- > 0) {
        throw new Error("simulated Firestore failure");
      }
      return realStore.deleteProfile(uid);
    },
  };
  const failing = await startApp({ userStore });
  const errors = console.error;
  console.error = () => {}; // the error handler logs the simulated failure

  let first;
  try {
    first = await deleteMe(failing, RETRY);
  } finally {
    console.error = errors;
  }

  assert.equal(first.status, 500);
  assert.equal(await exists(ref), false);
  assert.equal(await exists(userRef(RETRY)), true);
  const second = await deleteMe(failing, RETRY);
  assert.equal(second.status, 204);
  assert.equal(await exists(userRef(RETRY)), false);
  assert.equal(await authUserExists(RETRY), false);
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
