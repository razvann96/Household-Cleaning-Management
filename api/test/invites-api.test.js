import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { DAY_MS } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import {
  TOKEN_PATTERN,
  createToken,
  hashToken,
  redactInviteUrl,
} from "../src/invites.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and IDs of this file only (TEST-4).
const OWNER = "invites-api-owner";
const MEMBER = "invites-api-member";
const OUTSIDER = "invites-api-outsider";
const JOINER_A = "invites-api-joiner-a";
const JOINER_B = "invites-api-joiner-b";
const JOINER_C = "invites-api-joiner-c";
const NO_PROFILE = "invites-api-no-profile";
const USERS = [OWNER, MEMBER, OUTSIDER, JOINER_A, JOINER_B, JOINER_C];
const NOW = new Date("2026-12-08T10:00:00Z");
const daysFromNow = (days) => new Date(NOW.getTime() + days * DAY_MS);

let server;
let baseUrl;
let blindServer;
let blindUrl;
const tokens = {};

const listen = async (app) => {
  const instance = app.listen(0); // port 0: the system picks a free port
  await once(instance, "listening");
  return [instance, `http://localhost:${instance.address().port}`];
};

before(async () => {
  for (const uid of [...USERS, NO_PROFILE]) {
    await createTestUser(PID, {
      uid,
      displayName: uid,
      email: `${uid}@example.com`,
    });
    tokens[uid] = await idTokenFor(uid);
  }
  await getDb(PID).collection("users").doc(NO_PROFILE).delete();
  [server, baseUrl] = await listen(
    createApp({
      logRequests: false,
      firebaseProjectId: PID,
      now: () => NOW,
    }),
  );
  // Any store call fails the request with 500, so a 404 proves that nothing was read.
  const fail = () => {
    throw new Error("the store must not be called");
  };
  [blindServer, blindUrl] = await listen(
    createApp({
      logRequests: false,
      firebaseProjectId: PID,
      now: () => NOW,
      inviteStore: {
        previewInvite: fail,
        acceptInvite: fail,
      },
    }),
  );
  for (const uid of USERS) {
    await call("PUT", "/api/me", { uid });
  }
});

after(async () => {
  server.close();
  blindServer.close();
  await closeDb();
});

async function call(method, path, { uid = OWNER, url = baseUrl } = {}) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  const response = await fetch(`${url}${path}`, { method, headers });
  const text = await response.text();
  return {
    status: response.status,
    location: response.headers.get("location"),
    body: text === "" ? null : JSON.parse(text),
  };
}

const households = () => getDb(PID).collection("households");
const invites = () => getDb(PID).collection("invites");
const readDoc = async (ref) => (await ref.get()).data();
const profileOf = (uid) => readDoc(getDb(PID).collection("users").doc(uid));
const inviteCount = async (householdId) =>
  (await invites().where("householdId", "==", householdId).get()).size;

// A household with the owner and the given extra members.
async function seedHousehold(id, extra = {}) {
  const members = { [OWNER]: { name: "Owner", role: "owner" }, ...extra };
  await households()
    .doc(id)
    .set({
      name: `House ${id}`,
      timezone: "Europe/Bucharest",
      ownerId: OWNER,
      members,
      memberIds: Object.keys(members),
    });
  return `/api/households/${id}`;
}

// An invite written straight to Firestore; returns its token.
async function seedInvite(householdId, { createdAt = NOW, expiresAt } = {}) {
  const { token, tokenHash } = createToken();
  await invites()
    .doc()
    .set({
      householdId,
      tokenHash,
      createdBy: { uid: OWNER, name: "Owner" },
      createdAt,
      expiresAt: expiresAt ?? new Date(createdAt.getTime() + 7 * DAY_MS),
    });
  return token;
}

const asMember = { name: "Member", role: "member" };

test("POST /api/households/:householdId/invites returns a fresh token and stores only its hash", async () => {
  const path = await seedHousehold("invites-api-create");

  const first = await call("POST", `${path}/invites`);
  const second = await call("POST", `${path}/invites`);

  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(first.location, `${path}/invites/${first.body.id}`);
  assert.deepEqual(Object.keys(first.body).sort(), [
    "expiresAt",
    "id",
    "token",
  ]);
  assert.match(first.body.token, TOKEN_PATTERN);
  assert.match(second.body.token, TOKEN_PATTERN);
  assert.notEqual(first.body.token, second.body.token);
  assert.equal(first.body.expiresAt, daysFromNow(7).toISOString());
  const stored = await readDoc(invites().doc(first.body.id));
  assert.equal(stored.tokenHash, hashToken(first.body.token));
  assert.ok(!JSON.stringify(stored).includes(first.body.token));
});

test("POST /api/households/:householdId/invites with 10 active invites returns 409", async () => {
  const path = await seedHousehold("invites-api-cap");
  for (let i = 0; i < 10; i += 1) {
    await seedInvite("invites-api-cap");
  }
  await seedInvite("invites-api-cap", {
    createdAt: daysFromNow(-8),
    expiresAt: daysFromNow(-1),
  });

  const response = await call("POST", `${path}/invites`);

  assert.equal(response.status, 409);
  assert.equal(await inviteCount("invites-api-cap"), 11);
});

test("GET /api/households/:householdId/invites lists the active invites, newest first", async () => {
  const path = await seedHousehold("invites-api-list");
  await seedInvite("invites-api-list", { createdAt: daysFromNow(-2) });
  await seedInvite("invites-api-list", { createdAt: daysFromNow(-1) });
  await seedInvite("invites-api-list", {
    createdAt: daysFromNow(-9),
    expiresAt: daysFromNow(-2),
  });

  const response = await call("GET", `${path}/invites`);

  assert.equal(response.status, 200);
  assert.equal(response.body.length, 2);
  assert.deepEqual(
    response.body.map(({ createdAt }) => createdAt),
    [daysFromNow(-1).toISOString(), daysFromNow(-2).toISOString()],
  );
  for (const invite of response.body) {
    assert.deepEqual(Object.keys(invite).sort(), [
      "createdAt",
      "createdBy",
      "expiresAt",
      "id",
    ]);
  }
  assert.deepEqual(response.body[0].createdBy, { uid: OWNER, name: "Owner" });
});

test("DELETE /api/households/:householdId/invites/:inviteId revokes the link", async () => {
  const path = await seedHousehold("invites-api-revoke");
  const created = await call("POST", `${path}/invites`);

  const deleted = await call("DELETE", created.location);

  assert.equal(deleted.status, 204);
  const { token } = created.body;
  assert.equal((await call("GET", `/api/invites/${token}`)).status, 404);
  assert.equal(
    (await call("POST", `/api/invites/${token}/accept`, { uid: OUTSIDER }))
      .status,
    404,
  );
  assert.equal((await call("DELETE", `${path}/invites/unknown`)).status, 404);
});

test("a plain member gets 403 on the invite routes and nothing changes", async () => {
  const path = await seedHousehold("invites-api-member", {
    [MEMBER]: asMember,
  });
  await seedInvite("invites-api-member");
  const [invite] = (
    await invites().where("householdId", "==", "invites-api-member").get()
  ).docs;

  const responses = await Promise.all([
    call("POST", `${path}/invites`, { uid: MEMBER }),
    call("GET", `${path}/invites`, { uid: MEMBER }),
    call("DELETE", `${path}/invites/${invite.id}`, { uid: MEMBER }),
  ]);

  assert.deepEqual(
    responses.map(({ status }) => status),
    [403, 403, 403],
  );
  assert.equal(await inviteCount("invites-api-member"), 1);
});

test("GET /api/invites/:token previews the household without joining it", async () => {
  await seedHousehold("invites-api-preview");
  const token = await seedInvite("invites-api-preview");

  const outsider = await call("GET", `/api/invites/${token}`, {
    uid: OUTSIDER,
  });
  const owner = await call("GET", `/api/invites/${token}`);

  assert.equal(outsider.status, 200);
  assert.deepEqual(outsider.body, {
    householdName: "House invites-api-preview",
    invitedBy: "Owner",
    expiresAt: daysFromNow(7).toISOString(),
    alreadyMember: false,
  });
  assert.equal(owner.body.alreadyMember, true);
});

test("a malformed token answers 404 without a read; an expired invite answers 410", async () => {
  await seedHousehold("invites-api-expired");
  const expired = await seedInvite("invites-api-expired", {
    createdAt: daysFromNow(-8),
    expiresAt: daysFromNow(-1),
  });
  const short = "abcdefghij";

  for (const [method, path] of [
    ["GET", `/api/invites/${short}`],
    ["POST", `/api/invites/${short}/accept`],
  ]) {
    const response = await call(method, path, { url: blindUrl });
    assert.equal(response.status, 404);
  }
  const before = await readDoc(households().doc("invites-api-expired"));
  assert.equal((await call("GET", `/api/invites/${expired}`)).status, 410);
  const accepted = await call("POST", `/api/invites/${expired}/accept`, {
    uid: OUTSIDER,
  });
  assert.equal(accepted.status, 410);
  assert.deepEqual(
    await readDoc(households().doc("invites-api-expired")),
    before,
  );
});

test("POST /api/invites/:token/accept adds each user as a member, and the link stays usable", async () => {
  await seedHousehold("invites-api-join");
  const token = await seedInvite("invites-api-join");

  const first = await call("POST", `/api/invites/${token}/accept`, {
    uid: JOINER_A,
  });
  const second = await call("POST", `/api/invites/${token}/accept`, {
    uid: JOINER_B,
  });

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.deepEqual(first.body, { householdId: "invites-api-join" });
  assert.deepEqual(second.body, { householdId: "invites-api-join" });
  const stored = await readDoc(households().doc("invites-api-join"));
  assert.deepEqual(stored.members[JOINER_A], {
    name: JOINER_A,
    role: "member",
  });
  assert.deepEqual(stored.members[JOINER_B], {
    name: JOINER_B,
    role: "member",
  });
  assert.deepEqual(stored.memberIds, [OWNER, JOINER_A, JOINER_B]);
  for (const uid of [JOINER_A, JOINER_B]) {
    assert.equal(
      (await profileOf(uid)).householdIds.at(-1),
      "invites-api-join",
    );
  }
});

test("an existing member or the owner accepting changes nothing", async () => {
  await seedHousehold("invites-api-again", { [MEMBER]: asMember });
  const token = await seedInvite("invites-api-again");
  const before = await Promise.all([
    readDoc(households().doc("invites-api-again")),
    profileOf(MEMBER),
    profileOf(OWNER),
  ]);

  const member = await call("POST", `/api/invites/${token}/accept`, {
    uid: MEMBER,
  });
  const owner = await call("POST", `/api/invites/${token}/accept`);

  assert.equal(member.status, 200);
  assert.equal(owner.status, 200);
  assert.deepEqual(owner.body, { householdId: "invites-api-again" });
  const after = await Promise.all([
    readDoc(households().doc("invites-api-again")),
    profileOf(MEMBER),
    profileOf(OWNER),
  ]);
  assert.deepEqual(after, before);
  assert.equal(after[0].members[OWNER].role, "owner");
});

test("accepting into a household with 10 members returns 409 and changes nothing", async () => {
  const extra = {};
  for (let i = 1; i < 10; i += 1) {
    extra[`invites-api-filler-${i}`] = asMember;
  }
  await seedHousehold("invites-api-full", extra);
  const token = await seedInvite("invites-api-full");
  const before = await Promise.all([
    readDoc(households().doc("invites-api-full")),
    profileOf(JOINER_C),
  ]);

  const response = await call("POST", `/api/invites/${token}/accept`, {
    uid: JOINER_C,
  });

  assert.equal(response.status, 409);
  assert.deepEqual(
    await Promise.all([
      readDoc(households().doc("invites-api-full")),
      profileOf(JOINER_C),
    ]),
    before,
  );
});

test("accepting without a profile returns 409; an invite to a deleted household returns 404", async () => {
  await seedHousehold("invites-api-profile");
  const token = await seedInvite("invites-api-profile");
  const before = await readDoc(households().doc("invites-api-profile"));
  const orphan = await seedInvite("invites-api-gone");

  const noProfile = await call("POST", `/api/invites/${token}/accept`, {
    uid: NO_PROFILE,
  });
  const gone = await call("POST", `/api/invites/${orphan}/accept`, {
    uid: OUTSIDER,
  });

  assert.equal(noProfile.status, 409);
  assert.deepEqual(
    await readDoc(households().doc("invites-api-profile")),
    before,
  );
  assert.equal(await profileOf(NO_PROFILE), undefined);
  assert.equal(gone.status, 404);
});

test("every invite route without a bearer token returns 401", async () => {
  const path = "/api/households/invites-api-create/invites";
  const token = createToken().token;
  const responses = await Promise.all([
    call("POST", path, { uid: null }),
    call("GET", path, { uid: null }),
    call("DELETE", `${path}/some-id`, { uid: null }),
    call("GET", `/api/invites/${token}`, { uid: null }),
    call("POST", `/api/invites/${token}/accept`, { uid: null }),
  ]);

  assert.deepEqual(
    responses.map(({ status }) => status),
    [401, 401, 401, 401, 401],
  );
});

test("redactInviteUrl replaces only the invite token in a URL", () => {
  assert.equal(
    redactInviteUrl("/api/invites/abc?x=1"),
    "/api/invites/:token?x=1",
  );
  assert.equal(
    redactInviteUrl("/API/Invites/abc/accept"),
    "/API/Invites/:token/accept",
  );
  assert.equal(redactInviteUrl("/api/households/x"), "/api/households/x");
});
