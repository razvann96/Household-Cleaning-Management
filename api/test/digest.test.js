import { test } from "node:test";
import assert from "node:assert/strict";
import { digestMessage, isDigestDue } from "../src/digest/digest.js";

const ZONE = "Europe/Bucharest"; // UTC+2 in December

test("isDigestDue is false one minute before the member's digest time and true at it, with the household's day", () => {
  const due = (at, digestTime) =>
    isDigestDue({
      at: new Date(at),
      timezone: ZONE,
      digestTime,
      lastDigestDay: "2026-12-09",
    });

  assert.deepEqual(due("2026-12-10T05:59:00Z", "08:00"), {
    due: false,
    day: "2026-12-10",
  });
  assert.deepEqual(due("2026-12-10T06:00:00Z", "08:00"), {
    due: true,
    day: "2026-12-10",
  });
  // An unset digest time behaves as 08:00.
  assert.equal(due("2026-12-10T05:59:00Z", undefined).due, false);
  assert.equal(due("2026-12-10T06:00:00Z", undefined).due, true);
});

const chores = [
  { title: "Vase", minutes: 10 },
  { title: "Gunoi", minutes: 10 },
  { title: "Plante", minutes: 5 },
];

test("digestMessage counts the chores and their minutes in the member's language and links to Today", () => {
  assert.deepEqual(digestMessage(chores, "ro"), {
    title: "3 treburi azi · 25 min",
    body: "Vase, Gunoi, Plante",
    url: "/today",
    tag: "daily-digest",
  });
  assert.equal(digestMessage(chores, "en").title, "3 chores today · 25 min");
});

test("digestMessage returns null for a day without chores", () => {
  assert.equal(digestMessage([], "ro"), null);
});
