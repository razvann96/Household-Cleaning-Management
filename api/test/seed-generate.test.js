import { test } from "node:test";
import assert from "node:assert/strict";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import ro from "../../web/src/i18n/locales/catalog/ro.json" with { type: "json" };
import { nextDueAt } from "../src/recurrence.js";
import { ID_PATTERN } from "../src/routes/households.js";
import { generateDemoHouseholds } from "../src/seed/households.js";

const NOW = new Date("2026-12-04T10:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const STATUSES = ["done", "partial", "skipped", "postponed"];

const generate = () =>
  generateDemoHouseholds({ catalog, names: ro.catalog, now: NOW });

test("the generator returns the same data for the same now", () => {
  assert.deepEqual(generate(), generate());
});

test("the generated households hold consistent rooms, chores and completions", () => {
  const demos = generate();
  assert.deepEqual(
    demos.map(({ id }) => id),
    ["demo-apartment", "demo-studio"],
  );
  const chores = demos.flatMap((demo) => demo.chores);
  const completions = demos.flatMap((demo) => demo.completions);

  const types = new Set(chores.map((chore) => chore.recurrence.type));
  assert.deepEqual([...types].sort(), ["elastic", "fixed"]);
  for (const chore of chores.filter((c) => c.recurrence.type === "fixed")) {
    assert.ok(
      nextDueAt(chore.recurrence, NOW, "Europe/Bucharest"),
      chore.recurrence.rule,
    );
  }

  for (const demo of demos) {
    for (const room of demo.rooms) {
      const roomChores = demo.chores.filter(
        (chore) => chore.room.id === room.id,
      );
      assert.equal(room.choreCount, roomChores.length, room.id);
      for (const chore of roomChores) {
        const catalogId = chore.id.split("--")[1];
        assert.equal(chore.title, ro.catalog.chores[catalogId]);
        assert.deepEqual(chore.room, { id: room.id, name: room.name });
      }
    }
    for (const chore of demo.chores) {
      const own = demo.completions.filter(
        (c) =>
          c.chore.id === chore.id &&
          (c.status === "done" || c.status === "partial"),
      );
      const latest = own.reduce(
        (max, c) => (max === null || c.doneAt > max ? c.doneAt : max),
        null,
      );
      assert.deepEqual(chore.lastDoneAt, latest, chore.id);
    }
    const records = [...demo.rooms, ...demo.chores, ...demo.completions];
    const ids = [demo.id, ...records.map((record) => record.id)];
    for (const id of ids) {
      assert.match(id, ID_PATTERN);
    }
  }

  assert.deepEqual(
    [...new Set(completions.map((c) => c.status))].sort(),
    [...STATUSES].sort(),
  );
  for (const { doneAt } of completions) {
    assert.ok(
      doneAt >= new Date(NOW.getTime() - 60 * DAY_MS) && doneAt < NOW,
      doneAt.toISOString(),
    );
  }
});
