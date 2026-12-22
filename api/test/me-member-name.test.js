import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getAuthClient, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const RENAMER = {
  uid: "me-name-renamer",
  displayName: "Ana Pop",
  email: "me-name-renamer@example.com",
};
const NAMELESS = {
  uid: "me-name-nameless",
  displayName: "Ion Pop",
  email: "me-name-nameless@example.com",
};
const STEADY = {
  uid: "me-name-steady",
  displayName: "Maria Pop",
  email: "me-name-steady@example.com",
};
const OTHER = "me-name-other";

let server;
let url;

const households = () => getDb(PID).collection("households");
const profile = (uid) => getDb(PID).collection("users").doc(uid);
const read = async (ref) => (await ref.get()).data();

before(async () => {
  for (const user of [RENAMER, NAMELESS, STEADY]) {
    await createTestUser(PID, user);
  }
  server = createApp({ logRequests: false, firebaseProjectId: PID }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  url = `http://localhost:${server.address().port}/api/me`;
});

after(async () => {
  server.close();
  await closeDb();
});

const signIn = async (uid) =>
  fetch(url, {
    method: "PUT",
    headers: { Authorization: `Bearer ${await idTokenFor(uid)}` },
  });

// A household with the given { uid: { name, role } } members; the owner is the one with role owner.
async function seed(id, members) {
  const ref = households().doc(id);
  await ref.set({
    name: id,
    timezone: "Europe/Bucharest",
    ownerId: Object.keys(members).find((uid) => members[uid].role === "owner"),
    members,
    memberIds: Object.keys(members),
  });
  return ref;
}

// The profile as an earlier sign-in left it, listing the given households.
const seedProfile = ({ uid, displayName, email }, householdIds) =>
  profile(uid).set({ displayName, email, locale: "ro", householdIds });

test("PUT /api/me renames the caller in each household that lists them, keeping roles and other members (R1, R3)", async () => {
  const owned = await seed("me-name-owned", {
    [RENAMER.uid]: { name: "Ana Pop", role: "owner" },
    [OTHER]: { name: "Other", role: "member" },
  });
  const joined = await seed("me-name-joined", {
    [OTHER]: { name: "Other", role: "owner" },
    [RENAMER.uid]: { name: "Ana Pop", role: "member" },
  });
  // Stale: the profile still lists it, but the caller has left.
  const left = await seed("me-name-left", {
    [OTHER]: { name: "Other", role: "owner" },
  });
  await households().doc("me-name-deleted").delete();
  await seedProfile(RENAMER, [
    "me-name-owned",
    "me-name-joined",
    "me-name-left",
    "me-name-deleted",
  ]);
  await getAuthClient(PID).updateUser(RENAMER.uid, {
    displayName: "Ana Ionescu",
  });

  const response = await signIn(RENAMER.uid);

  assert.equal(response.status, 200);
  assert.deepEqual((await read(owned)).members, {
    [RENAMER.uid]: { name: "Ana Ionescu", role: "owner" },
    [OTHER]: { name: "Other", role: "member" },
  });
  assert.deepEqual((await read(joined)).members, {
    [OTHER]: { name: "Other", role: "owner" },
    [RENAMER.uid]: { name: "Ana Ionescu", role: "member" },
  });
  assert.deepEqual((await read(left)).members, {
    [OTHER]: { name: "Other", role: "owner" },
  });
  assert.equal((await households().doc("me-name-deleted").get()).exists, false);
});

test("PUT /api/me without a name claim stores the e-mail as the member name (R2)", async () => {
  const home = await seed("me-name-nameless-home", {
    [NAMELESS.uid]: { name: "Ion Pop", role: "owner" },
  });
  await seedProfile(NAMELESS, ["me-name-nameless-home"]);
  await getAuthClient(PID).updateUser(NAMELESS.uid, { displayName: null });

  const response = await signIn(NAMELESS.uid);

  assert.equal(response.status, 200);
  assert.equal((await response.json()).displayName, null); // the token had no name claim
  assert.deepEqual((await read(home)).members[NAMELESS.uid], {
    name: NAMELESS.email,
    role: "owner",
  });
});

test("PUT /api/me does not write a household that already holds the current name (R4)", async () => {
  const home = await seed("me-name-steady-home", {
    [STEADY.uid]: { name: STEADY.displayName, role: "owner" },
  });
  await seedProfile(STEADY, ["me-name-steady-home"]);
  const before = (await home.get()).updateTime;

  const response = await signIn(STEADY.uid);

  assert.equal(response.status, 200);
  assert.ok((await home.get()).updateTime.isEqual(before));
});
