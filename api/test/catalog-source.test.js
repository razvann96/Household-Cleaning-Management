import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import { CATALOG_KEY_PATTERN } from "../src/routes/catalog.js";

const LIST_KINDS = [
  "roomTypes",
  "appliances",
  "actions",
  "chores",
  "templates",
];
const NOTIFY_VALUES = ["never", "digest", "push"];

const idsOf = (kind) => new Set(catalog[kind].map((item) => item.id));

function isIntegerIn(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

test("the catalog source holds the MVP library with unique ids and valid references", () => {
  for (const kind of LIST_KINDS) {
    assert.equal(idsOf(kind).size, catalog[kind].length, `${kind} ids repeat`);
    for (const { id } of catalog[kind]) {
      assert.match(id, CATALOG_KEY_PATTERN);
    }
  }
  assert.equal(catalog.roomTypes.length, 9);
  assert.equal(catalog.appliances.length, 15);
  assert.equal(catalog.actions.length, 10);
  assert.equal(catalog.templates.length, 3);
  assert.ok(catalog.chores.length >= 50 && catalog.chores.length <= 60);

  const roomTypes = idsOf("roomTypes");
  const appliances = idsOf("appliances");
  const actions = idsOf("actions");
  for (const chore of catalog.chores) {
    const inRoom = roomTypes.has(chore.roomType);
    const onAppliance = appliances.has(chore.appliance);
    assert.ok(inRoom !== onAppliance, `${chore.id}: not exactly one target`);
    assert.ok(actions.has(chore.action), `${chore.id}: unknown action`);
  }

  const targets = new Set(
    catalog.chores.map((chore) => chore.roomType ?? chore.appliance),
  );
  for (const id of [...roomTypes, ...appliances]) {
    assert.ok(targets.has(id), `${id} has no chore`);
  }

  for (const template of catalog.templates) {
    for (const room of template.rooms) {
      assert.ok(roomTypes.has(room.roomType), `${template.id}: unknown room`);
      for (const appliance of room.appliances) {
        assert.ok(appliances.has(appliance), `${template.id}: ${appliance}`);
      }
    }
  }
});

test("every catalog chore has exactly the required fields with allowed values", () => {
  for (const chore of catalog.chores) {
    const target = "roomType" in chore ? "roomType" : "appliance";
    assert.deepEqual(
      Object.keys(chore).sort(),
      [
        "action",
        "effort",
        "id",
        "importance",
        "minutes",
        "notify",
        "recurrence",
        target,
      ].sort(),
      chore.id,
    );
    assert.deepEqual(Object.keys(chore.recurrence).sort(), [
      "everyDays",
      "type",
    ]);
    assert.equal(chore.recurrence.type, "elastic", chore.id);
    assert.ok(isIntegerIn(chore.recurrence.everyDays, 1, 365), chore.id);
    assert.ok(isIntegerIn(chore.minutes, 1, 240), chore.id);
    assert.ok(isIntegerIn(chore.effort, 1, 3), chore.id);
    assert.ok(isIntegerIn(chore.importance, 1, 3), chore.id);
    assert.ok(NOTIFY_VALUES.includes(chore.notify), chore.id);
  }
});

// Relative to this file, since npm --prefix api runs the tests from api/.
async function readCatalogLocale(locale) {
  const url = new URL(
    `../../web/src/i18n/locales/catalog/${locale}.json`,
    import.meta.url,
  );
  return JSON.parse(await readFile(url, "utf8")).catalog;
}

// The API keeps its own copy, so a deploy of api/ alone has the names; the web files stay the source.
test("the API names files equal the web files in both locales", async () => {
  for (const locale of ["ro", "en"]) {
    const url = new URL(`../src/catalog/names/${locale}.json`, import.meta.url);
    const copy = JSON.parse(await readFile(url, "utf8")).catalog;
    assert.deepEqual(copy, await readCatalogLocale(locale), locale);
  }
});

test("every catalog key has a Romanian and an English name without vue-i18n message syntax", async () => {
  for (const locale of ["ro", "en"]) {
    const names = await readCatalogLocale(locale);
    for (const kind of LIST_KINDS) {
      for (const { id } of catalog[kind]) {
        const name = names[kind]?.[id];
        assert.equal(typeof name, "string", `${locale}: ${kind}.${id}`);
        assert.match(name, /^[^{}@|]+$/, `${locale}: ${kind}.${id}`);
      }
    }
  }
});
