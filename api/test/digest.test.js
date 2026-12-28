import { test } from "node:test";
import assert from "node:assert/strict";
import { digestMessage, isDigestDue } from "../src/digest/digest.js";
import { startDigestScheduler } from "../src/digest/run.js";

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

test("isDigestDue holds the digest back while the local time is inside quiet hours, until they end", () => {
  const due = (at, quietHours) =>
    isDigestDue({
      at: new Date(at),
      timezone: ZONE,
      digestTime: "08:00",
      quietHours,
      lastDigestDay: "2026-12-09",
    }).due;
  const overnight = { from: "22:00", to: "09:00" };

  assert.equal(due("2026-12-10T06:00:00Z", overnight), false); // 08:00 local
  assert.equal(due("2026-12-10T06:59:00Z", overnight), false); // 08:59 local
  assert.equal(due("2026-12-10T07:00:00Z", overnight), true); // 09:00 local
  // A window later in the day does not hold an 08:00 digest.
  assert.equal(
    due("2026-12-10T06:00:00Z", { from: "12:00", to: "14:00" }),
    true,
  );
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

test("startDigestScheduler runs on each tick, skips a tick while a run is pending and survives a failed run", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const logged = t.mock.method(console, "error", () => {});
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  let finish;
  let fail = false;
  const runOnce = t.mock.fn(() =>
    fail
      ? Promise.reject(new Error("boom"))
      : new Promise((resolve) => {
          finish = resolve;
        }),
  );
  const stop = startDigestScheduler(runOnce, { intervalMs: 1000 });
  t.after(stop);

  t.mock.timers.tick(1000);
  assert.equal(runOnce.mock.callCount(), 1);
  t.mock.timers.tick(1000); // the first run is still pending
  assert.equal(runOnce.mock.callCount(), 1);

  finish();
  await settle();
  fail = true;
  t.mock.timers.tick(1000);
  assert.equal(runOnce.mock.callCount(), 2);
  await settle();
  const messages = logged.mock.calls.map((call) => String(call.arguments[0]));
  assert.ok(
    messages.some((message) => /boom/.test(message)),
    "the failed run is logged",
  );

  fail = false;
  t.mock.timers.tick(1000); // the failed run did not stop the timer
  assert.equal(runOnce.mock.callCount(), 3);
});
