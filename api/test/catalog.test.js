import { test, after } from "node:test";
import assert from "node:assert/strict";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import { createCatalogStore } from "../src/db/catalog.js";
import { closeDb } from "../src/db/firestore.js";

const PROJECT_ID = "demo-household-cleaning";
const LIST_KINDS = ["roomTypes", "appliances", "actions", "chores"];

const store = createCatalogStore(PROJECT_ID);

after(() => closeDb());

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
