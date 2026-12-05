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

const build = () =>
  buildNewHousehold({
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
