import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { closeDb, getBucket, getDb } from "../src/db/firestore.js";
import { PID, createTestUser, idTokenFor } from "./helpers/auth.js";

// uids and households of this file only (TEST-4).
const MEMBER = "photos-api-member";
const OUTSIDER = "photos-api-outsider";
const BUCKET = `${PID}.appspot.com`;
const NOW = new Date("2026-12-09T10:00:00Z");
const COMPLETION = "wipe--2026-12-08";

// A few bytes after each signature are enough for the check (R3).
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 5, 6]);

let server;
let baseUrl;
const tokens = {};

before(async () => {
  for (const uid of [MEMBER, OUTSIDER]) {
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
    storageBucket: BUCKET,
    now: () => NOW,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await closeDb();
});

const householdRef = (id) => getDb(PID).collection("households").doc(id);
const completionRef = (id) =>
  householdRef(id).collection("completions").doc(COMPLETION);
const object = (id) =>
  getBucket(PID, BUCKET).file(
    `households/${id}/completions/${COMPLETION}/photo`,
  );
const photoPath = (id, completionId = COMPLETION) =>
  `/api/households/${id}/chores/wipe/completions/${completionId}/photo`;

// A household of MEMBER with one completion of the chore "wipe", written directly.
async function seed(id) {
  await householdRef(id).set({
    name: id,
    timezone: "Europe/Bucharest",
    ownerId: MEMBER,
    members: { [MEMBER]: { name: "Member", role: "owner" } },
    memberIds: [MEMBER],
  });
  await completionRef(id).set({
    chore: { id: "wipe", title: "Wipe the counter" },
    room: { id: "kitchen", name: "Kitchen" },
    by: { uid: MEMBER, name: "Member" },
    status: "done",
    doneAt: new Date("2026-12-08T09:00:00Z"),
    minutes: 0,
  });
}

async function send(method, path, { uid = MEMBER, type, body } = {}) {
  const headers = uid ? { Authorization: `Bearer ${tokens[uid]}` } : {};
  if (type) {
    headers["Content-Type"] = type;
  }
  return fetch(`${baseUrl}${path}`, { method, headers, body });
}
const put = (id, bytes, type = "image/jpeg", options = {}) =>
  send("PUT", photoPath(id), { type, body: bytes, ...options });

test("PUT /photo stores a JPEG and returns the completion with its photo (R1)", async () => {
  await seed("photos-api-put");

  const response = await put("photos-api-put", JPEG);

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.id, COMPLETION);
  assert.deepEqual(body.photo, {
    contentType: "image/jpeg",
    size: JPEG.length,
    uploadedAt: NOW.toISOString(),
  });
  const [bytes] = await object("photos-api-put").download();
  assert.deepEqual(bytes, JPEG);
});

test("PUT /photo replaces the earlier photo, leaving one object (R2)", async () => {
  await seed("photos-api-replace");
  assert.equal((await put("photos-api-replace", PNG, "image/png")).status, 200);

  const response = await put("photos-api-replace", JPEG);

  assert.equal((await response.json()).photo.contentType, "image/jpeg");
  const [files] = await getBucket(PID, BUCKET).getFiles({
    prefix: "households/photos-api-replace/",
  });
  assert.equal(files.length, 1);
  assert.equal(files[0].metadata.contentType, "image/jpeg");
});

test("PUT /photo with another type, bytes that do not match or an empty body returns 400 and stores nothing (R3)", async () => {
  await seed("photos-api-invalid");

  const statuses = [
    (await put("photos-api-invalid", Buffer.from("GIF89a..."), "image/gif"))
      .status,
    (await put("photos-api-invalid", PNG, "image/jpeg")).status,
    (await put("photos-api-invalid", Buffer.alloc(0))).status,
  ];

  assert.deepEqual(statuses, [400, 400, 400]);
  assert.equal(
    (await completionRef("photos-api-invalid").get()).get("photo"),
    undefined,
  );
  assert.equal((await object("photos-api-invalid").exists())[0], false);
});

test("PUT /photo over 5 MB returns 413 naming the limit and stores nothing (R4)", async () => {
  await seed("photos-api-large");
  const large = Buffer.concat([JPEG, Buffer.alloc(6 * 1024 * 1024)]);

  const response = await put("photos-api-large", large);

  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), {
    error: "Request body is larger than 5 MB",
  });
  assert.equal(
    (await completionRef("photos-api-large").get()).get("photo"),
    undefined,
  );
  assert.equal((await object("photos-api-large").exists())[0], false);
});

test("GET /photo returns the stored bytes with their type and Cache-Control private (R5)", async () => {
  await seed("photos-api-get");
  await put("photos-api-get", PNG, "image/png");

  const response = await send("GET", photoPath("photos-api-get"));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(response.headers.get("cache-control"), "private");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), PNG);
});

test("GET /photo labels the bytes with the stored object's type, not the completion's copy (R11)", async () => {
  await seed("photos-api-type");
  await put("photos-api-type", PNG, "image/png");
  await completionRef("photos-api-type").update({
    "photo.contentType": "image/jpeg",
  });

  const response = await send("GET", photoPath("photos-api-type"));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
});

test("DELETE /photo removes the object and the photo field; GET then returns 404 (R6)", async () => {
  await seed("photos-api-delete");
  await put("photos-api-delete", JPEG);

  const response = await send("DELETE", photoPath("photos-api-delete"));

  assert.equal(response.status, 204);
  assert.equal((await object("photos-api-delete").exists())[0], false);
  assert.equal(
    (await completionRef("photos-api-delete").get()).get("photo"),
    undefined,
  );
  assert.equal((await send("GET", photoPath("photos-api-delete"))).status, 404);
});

test("the photo routes return 404 for an unknown completion, and GET and DELETE for a completion without a photo (R7)", async () => {
  await seed("photos-api-missing");
  const unknown = photoPath("photos-api-missing", "wipe--2026-12-01");

  const responses = [
    await send("PUT", unknown, { type: "image/jpeg", body: JPEG }),
    await send("GET", unknown),
    await send("DELETE", unknown),
    await send("GET", photoPath("photos-api-missing")),
    await send("DELETE", photoPath("photos-api-missing")),
  ];

  assert.deepEqual(
    await Promise.all(
      responses.map(async (r) => [r.status, (await r.json()).error]),
    ),
    [
      [404, "Completion not found"],
      [404, "Completion not found"],
      [404, "Completion not found"],
      [404, "Photo not found"],
      [404, "Photo not found"],
    ],
  );
  assert.equal((await object("photos-api-missing").exists())[0], false);
});

test("undoing a completion with a photo deletes the object (R8)", async () => {
  await seed("photos-api-undo");
  await put("photos-api-undo", JPEG);

  const response = await send(
    "DELETE",
    `/api/households/photos-api-undo/chores/wipe/completions/${COMPLETION}`,
  );

  assert.equal(response.status, 204);
  assert.equal((await object("photos-api-undo").exists())[0], false);
});

test("the photo routes return 401 without a token and 403 to a non-member (R9)", async () => {
  await seed("photos-api-auth");

  const statuses = [
    (await put("photos-api-auth", JPEG, "image/jpeg", { uid: null })).status,
    (await send("GET", photoPath("photos-api-auth"), { uid: null })).status,
    (await put("photos-api-auth", JPEG, "image/jpeg", { uid: OUTSIDER }))
      .status,
    (await send("GET", photoPath("photos-api-auth"), { uid: OUTSIDER })).status,
  ];

  assert.deepEqual(statuses, [401, 401, 403, 403]);
  assert.equal((await object("photos-api-auth").exists())[0], false);
});

test("the history list carries the photo metadata and nothing else about the object (R10)", async () => {
  await seed("photos-api-history");
  await put("photos-api-history", JPEG);

  const response = await send(
    "GET",
    "/api/households/photos-api-history/completions",
  );

  const [item] = (await response.json()).completions;
  assert.deepEqual(item.photo, {
    contentType: "image/jpeg",
    size: JPEG.length,
    uploadedAt: NOW.toISOString(),
  });
});
