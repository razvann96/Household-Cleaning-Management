import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const A = "members-api-a";
const B = "members-api-b";
const C = "members-api-c";
const M = "members-api-m";
const SOLE = "members-api-sole";
const OTHER = "members-api-other-household";

let server;
let baseUrl;
const tokens = {};

const households = () => getDb(PID).collection("households");
const profile = (uid) => getDb(PID).collection("users").doc(uid);
const read = async (ref) => (await ref.get()).data();

before(async () => {
  for (const uid of [A, B, C, M, SOLE]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  server = createApp({ logRequests: false, firebaseProjectId: PID }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
  for (const uid of [A, B, C, M, SOLE]) {
    await call("PUT", "/api/me", { uid });
  }
});

after(async () => {
  server.close();
  await closeDb();
});

async function call(method, path, { uid = A, body } = {}) {
  const headers = { Authorization: `Bearer ${tokens[uid]}` };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text(); // a 204 has no body
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

// A household of the given members, the first one the owner, linked to each member's profile as the
// current household. Returns its reference.
async function seed(id, memberIds) {
  const ref = households().doc(id);
  await ref.set({
    name: id,
    timezone: "Europe/Bucharest",
    ownerId: memberIds[0],
    members: Object.fromEntries(
      memberIds.map((uid, i) => [
        uid,
        { name: uid, role: i === 0 ? "owner" : "member" },
      ]),
    ),
    memberIds,
  });
  for (const uid of memberIds) {
    await profile(uid).update({
      householdIds: [OTHER, id],
      currentHouseholdId: id,
    });
  }
  return ref;
}

const remove = (householdId, memberId, uid) =>
  call("DELETE", `/api/households/${householdId}/members/${memberId}`, {
    uid,
  });

test("DELETE /api/households/:householdId/members/:memberId lets a member leave: chores go to the pool, history stays", async () => {
  const ref = await seed("members-api-leave", [A, M]);
  await ref.collection("chores").doc("mine").set({ name: "Mine", assignee: M });
  await ref.collection("chores").doc("hers").set({ name: "Hers", assignee: A });
  const completion = ref.collection("completions").doc("mine--2026-12-01");
  await completion.set({ chore: { id: "mine" }, by: { uid: M }, minutes: 10 });
  const stats = ref.collection("stats").doc("2026-12");
  await stats.set({ minutes: { [M]: 10 } });

  const response = await remove("members-api-leave", M, M);

  assert.equal(response.status, 204);
  const stored = await read(ref);
  assert.deepEqual(stored.memberIds, [A]);
  assert.equal(M in stored.members, false);
  assert.equal(
    (await call("GET", "/api/households/members-api-leave", { uid: M })).status,
    403,
  );
  const left = await read(profile(M));
  assert.deepEqual(left.householdIds, [OTHER]);
  assert.equal("currentHouseholdId" in left, false);
  assert.equal(
    await read(ref.collection("chores").doc("mine")).then((c) => c.assignee),
    null,
  );
  assert.equal(
    await read(ref.collection("chores").doc("hers")).then((c) => c.assignee),
    A,
  );
  assert.deepEqual(await read(completion), {
    chore: { id: "mine" },
    by: { uid: M },
    minutes: 10,
  });
  assert.deepEqual(await read(stats), { minutes: { [M]: 10 } });
});

test("DELETE /api/households/:householdId/members/:memberId by the owner removes another member", async () => {
  const ref = await seed("members-api-remove", [A, B]);

  const response = await remove("members-api-remove", B, A);

  assert.equal(response.status, 204);
  const stored = await read(ref);
  assert.deepEqual(stored.memberIds, [A]);
  assert.equal(B in stored.members, false);
  assert.deepEqual((await read(profile(B))).householdIds, [OTHER]);
});

test("DELETE /api/households/:householdId/members/:memberId for another member by a non-owner returns 403", async () => {
  const ref = await seed("members-api-forbidden", [A, B, C]);
  const before = await read(ref);

  const response = await remove("members-api-forbidden", C, B);

  assert.equal(response.status, 403);
  assert.deepEqual(await read(ref), before);
});

test("DELETE /api/households/:householdId/members/:memberId with an unknown uid returns 404", async () => {
  const ref = await seed("members-api-unknown", [A, B]);
  const before = await read(ref);

  const response = await remove("members-api-unknown", "constructor", A);

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { error: "Member not found" });
  assert.deepEqual(await read(ref), before);
});

test("DELETE /api/households/:householdId/members/:memberId by the leaving owner makes the next member owner", async () => {
  const ref = await seed("members-api-heir", [A, B, C]);

  const response = await remove("members-api-heir", A, A);

  assert.equal(response.status, 204);
  const stored = await read(ref);
  assert.equal(stored.ownerId, B);
  assert.deepEqual(stored.memberIds, [B, C]);
  assert.equal(stored.members[B].role, "owner");
  assert.equal(stored.members[C].role, "member");
  assert.deepEqual((await read(profile(A))).householdIds, [OTHER]);
});

test("DELETE /api/households/:householdId/members/:memberId by the sole member returns 409", async () => {
  const ref = await seed("members-api-sole", [SOLE]);
  const before = await read(ref);
  const beforeProfile = await read(profile(SOLE));

  const response = await remove("members-api-sole", SOLE, SOLE);

  assert.equal(response.status, 409);
  assert.deepEqual(await read(ref), before);
  assert.deepEqual(await read(profile(SOLE)), beforeProfile);
});

test("PATCH /api/households/:householdId with ownerId transfers ownership and swaps the roles", async () => {
  const ref = await seed("members-api-transfer", [A, B]);
  const path = "/api/households/members-api-transfer";

  const response = await call("PATCH", path, { body: { ownerId: B } });

  assert.equal(response.status, 200);
  for (const household of [response.body, await read(ref)]) {
    assert.equal(household.ownerId, B);
    assert.equal(household.members[B].role, "owner");
    assert.equal(household.members[A].role, "member");
  }
  assert.equal("memberIds" in response.body, false);
  const late = await call("PATCH", path, { body: { ownerId: A } });
  assert.equal(late.status, 403);
});

test("PATCH /api/households/:householdId with an ownerId that is not a member returns 400; its own uid changes nothing", async () => {
  const ref = await seed("members-api-bad-owner", [A, B]);
  const path = "/api/households/members-api-bad-owner";
  const before = await read(ref);

  for (const ownerId of ["nobody", 5]) {
    const response = await call("PATCH", path, { body: { ownerId } });
    assert.equal(response.status, 400);
    assert.equal(
      response.body.fields.ownerId,
      "Must be a member of this household",
    );
  }
  assert.deepEqual(await read(ref), before);

  const self = await call("PATCH", path, { body: { ownerId: A } });
  assert.equal(self.status, 200);
  assert.equal(self.body.ownerId, A);
  assert.deepEqual(await read(ref), before);
});
