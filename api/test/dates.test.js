import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKey, dueState } from "../src/dates.js";

// 2026-12-10T22:30Z is already the 11th in Auckland (UTC+13) but still the 10th in UTC.
const NOW = new Date("2026-12-10T22:30:00Z");
const ZONE = "Pacific/Auckland";

test("dayKey uses the calendar day of the time zone, not the UTC day", () => {
  assert.equal(dayKey(NOW, ZONE), "2026-12-11");
  assert.equal(dayKey(NOW, "UTC"), "2026-12-10");
});

test("dueState compares local calendar days near local midnight", () => {
  const at = (iso) => dueState(new Date(iso), NOW, ZONE);

  assert.equal(at("2026-12-10T20:00:00Z"), "today"); // 11th 09:00 local
  assert.equal(at("2026-12-10T10:00:00Z"), "overdue"); // 10th 23:00 local
  assert.equal(at("2026-12-11T12:00:00Z"), "upcoming"); // 12th 01:00 local
  assert.equal(dueState(null, NOW, ZONE), null);
});
