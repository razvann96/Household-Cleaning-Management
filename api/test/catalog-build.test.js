import { test } from "node:test";
import assert from "node:assert/strict";
import catalog from "../src/catalog/catalog.json" with { type: "json" };
import ro from "../src/catalog/names/ro.json" with { type: "json" };
import { buildNewHousehold, firstDueAt } from "../src/catalog/build.js";
import { addDays, dayKey, startOfDay } from "../src/dates.js";

const TIME_ZONE = "Europe/Bucharest";
// 23:30 UTC is already 5 December in Bucharest, so `today` must come from the zone, not from UTC.
const NOW = new Date("2026-12-04T23:30:00Z");
const TODAY = "2026-12-05";

const build = (exclude) =>
  buildNewHousehold({
    exclude,
    catalog,
    names: ro.catalog,
    templateId: "house",
    name: "Casa",
    timezone: TIME_ZONE,
    owner: { uid: "u1", name: "Ana" },
    now: NOW,
  });

test("a new house gets staggered first due days within each chore's first cycle", () => {
  const { chores } = build();
  const groups = new Map();
  for (const chore of chores) {
    const { everyDays } = chore.recurrence;
    const day = dayKey(chore.nextDueAt, TIME_ZONE);
    assert.equal(
      chore.nextDueAt.getTime(),
      startOfDay(day, TIME_ZONE).getTime(),
      `${chore.id}: not a local midnight`,
    );
    assert.ok(day >= TODAY, chore.id);
    assert.ok(day <= addDays(TODAY, everyDays - 1), chore.id);
    groups.set(everyDays, [...(groups.get(everyDays) ?? []), day]);
  }
  assert.deepEqual(new Set(groups.get(1)), new Set([TODAY]));
  for (const [everyDays, days] of groups) {
    assert.equal(
      new Set(days).size,
      Math.min(days.length, everyDays),
      `${everyDays}-day group`,
    );
  }
  // The rare jobs spread over the cycle instead of arriving in its first days.
  const latest90 = groups.get(90).sort().at(-1);
  assert.ok(latest90 >= addDays(TODAY, 45), latest90);
});

test("the same input builds the same household", () => {
  assert.deepEqual(build(), build());
});

test("a fixed weekly rule is first due within the next 7 days", () => {
  const due = firstDueAt(
    { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=SA" },
    0,
    1,
    TODAY,
    TIME_ZONE,
  );
  const day = dayKey(due, TIME_ZONE);

  // 5 December 2026 is a Saturday: today itself counts.
  assert.equal(day, TODAY);
  assert.ok(day <= addDays(TODAY, 6));
});

test("excluded rooms, appliances and chores are left out, with their dependents (R2-R5)", () => {
  const all = build();
  const kitchenFridge = all.chores.filter(
    (c) => c.room.id === "kitchen" && c.appliance?.type === "fridge",
  );
  const bedroomChore = all.chores.find((c) => c.room.id === "bedroom");
  assert.ok(kitchenFridge.length > 0 && bedroomChore);

  const kept = build({
    rooms: ["bedroom-2"],
    appliances: [{ roomId: "kitchen", type: "fridge" }],
    chores: [bedroomChore.id, "bedroom-2--not-built-anyway"],
  });

  assert.ok(!kept.rooms.some((r) => r.id === "bedroom-2"));
  assert.ok(kept.rooms.some((r) => r.id === "bedroom"));
  const kitchen = kept.rooms.find((r) => r.id === "kitchen");
  assert.ok(!kitchen.appliances.some((a) => a.type === "fridge"));
  assert.ok(kitchen.appliances.length > 0);
  assert.ok(!kept.chores.some((c) => c.room.id === "bedroom-2"));
  assert.ok(!kept.chores.some((c) => kitchenFridge.some((k) => k.id === c.id)));
  assert.ok(!kept.chores.some((c) => c.id === bedroomChore.id));
  assert.ok(kept.chores.some((c) => c.room.id === "bedroom"));
  assert.ok(kept.chores.some((c) => c.room.id === "kitchen"));
  for (const room of kept.rooms) {
    assert.equal(
      room.choreCount,
      kept.chores.filter((c) => c.room.id === room.id).length,
    );
  }
  for (const chore of kept.chores) {
    const day = dayKey(chore.nextDueAt, TIME_ZONE);
    assert.ok(day >= TODAY, chore.id);
    assert.ok(day <= addDays(TODAY, chore.recurrence.everyDays - 1), chore.id);
  }
});
