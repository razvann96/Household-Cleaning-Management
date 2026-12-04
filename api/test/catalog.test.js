import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import { createApp } from "../src/app.js";
import { createCatalogStore } from "../src/db/catalog.js";
import { closeDb } from "../src/db/firestore.js";

const PROJECT_ID = "demo-household-cleaning";
const LIST_KINDS = ["roomTypes", "appliances", "actions", "chores"];

const store = createCatalogStore(PROJECT_ID);

let server;
let baseUrl;

before(async () => {
  await store.write(catalog);
  server = createApp({
    logRequests: false,
    firebaseProjectId: PROJECT_ID,
  }).listen(0); // port 0: the system picks a free port
  await once(server, "listening");
  baseUrl = `http://localhost:${server.address().port}/api/catalog`;
});

after(async () => {
  server.close();
  await closeDb();
});

async function readEverything() {
  const lists = {};
  for (const kind of LIST_KINDS) {
    lists[kind] = await store.listItems(kind);
  }
  const summaries = await store.listTemplateSummaries();
  const templates = await Promise.all(
    catalog.templates.map(({ id }) => store.getTemplate(id)),
  );
  return { lists, summaries, templates };
}

const sortedIds = (items) => items.map((item) => item.id).sort();

test("writing the catalog twice leaves one document per key and the same data as one write", async () => {
  await store.write(catalog);
  const first = await readEverything();
  const counts = await store.write(catalog);
  const second = await readEverything();

  for (const kind of LIST_KINDS) {
    assert.deepEqual(sortedIds(second.lists[kind]), sortedIds(catalog[kind]));
  }
  assert.deepEqual(sortedIds(second.summaries), sortedIds(catalog.templates));
  assert.deepEqual(second, first);
  assert.deepEqual(counts, {
    roomTypes: 9,
    appliances: 15,
    actions: 10,
    chores: catalog.chores.length,
    templates: 3,
  });
});

test("the catalog list routes return every item of their kind with its fields", async () => {
  const routes = {
    "room-types": "roomTypes",
    appliances: "appliances",
    actions: "actions",
    chores: "chores",
  };
  for (const [path, kind] of Object.entries(routes)) {
    const response = await fetch(`${baseUrl}/${path}`);
    assert.equal(response.status, 200, path);
    const items = await response.json();
    assert.equal(items.length, catalog[kind].length, path);
    if (kind === "chores") {
      const expected = catalog.chores.find(
        (chore) => chore.id === "kitchen-wipe-counters",
      );
      assert.deepEqual(
        items.find((chore) => chore.id === expected.id),
        expected,
      );
    }
  }
});

test("GET /api/catalog/templates returns the three template summaries without their chore trees", async () => {
  const response = await fetch(`${baseUrl}/templates`);

  assert.equal(response.status, 200);
  const summaries = await response.json();
  assert.equal(summaries.length, 3);
  for (const summary of summaries) {
    assert.deepEqual(Object.keys(summary).sort(), ["id", "roomTypes"]);
  }
});

test("GET /api/catalog/templates/:templateId returns the whole tree, and 404 for an unknown or malformed ID", async () => {
  const response = await fetch(`${baseUrl}/templates/studio`);

  assert.equal(response.status, 200);
  const studio = await response.json();
  assert.equal(studio.id, "studio");
  const kitchen = studio.rooms.find((room) => room.roomType === "kitchen");
  assert.ok(
    kitchen.chores.some((chore) => chore.id === "kitchen-wipe-counters"),
  );
  const fridge = kitchen.appliances.find(
    ({ appliance }) => appliance === "fridge",
  );
  assert.ok(fridge.chores.some((chore) => chore.id === "fridge-wipe-shelves"));

  // studio%2Fx: a decoded slash; Bad%2Fid: capitals; 65 characters: over the length cap.
  for (const templateId of ["nope", "studio%2Fx", "Bad%2Fid", "a".repeat(65)]) {
    const missing = await fetch(`${baseUrl}/templates/${templateId}`);
    assert.equal(missing.status, 404, templateId);
    assert.deepEqual(await missing.json(), { error: "Template not found" });
  }
});
