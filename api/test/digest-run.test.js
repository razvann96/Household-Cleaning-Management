import { test, after } from "node:test";
import assert from "node:assert/strict";
import { startOfDay } from "../src/dates.js";
import { closeDb, getDb } from "../src/db/firestore.js";
import { createHouseholdStore } from "../src/db/households.js";
import { createUserStore } from "../src/db/users.js";
import { runDigest } from "../src/digest/run.js";

// A project of its own: runDigest reads every push subscription of its project (TEST-4).
// The emulator in single-project mode writes a "Multiple projectIds" warning to firestore-debug.log; not a failure.
const PID = "demo-digest-run";
const ZONE = "Europe/Bucharest";
const NOW = new Date("2026-12-10T07:00:00Z"); // 09:00 in Bucharest
const DAY = "2026-12-10";
const KITCHEN = { id: "kitchen", name: "Kitchen" };

const db = () => getDb(PID);
const userStore = createUserStore(PID);
const householdStore = createHouseholdStore(PID);

after(() => closeDb());

const chore = (title, minutes, notify) => ({
  title,
  room: KITCHEN,
  appliance: null,
  action: null,
  recurrence: { type: "elastic", everyDays: 7 },
  minutes,
  effort: 2,
  importance: 2,
  notify,
  assignee: null,
  nextDueAt: startOfDay(DAY, ZONE),
  lastDoneAt: null,
});

// A household of one member with the given chores, the member's profile and their subscriptions.
// The subscriptions are deleted after the test, even when it fails, so the next runs do not see them.
async function seedMember(t, uid, { profile = {}, chores = [], devices = 1 }) {
  const householdId = `${uid}-home`;
  const home = db().collection("households").doc(householdId);
  await home.set({
    name: householdId,
    timezone: ZONE,
    ownerId: uid,
    members: { [uid]: { name: uid, role: "owner" } },
    memberIds: [uid],
  });
  for (const [i, data] of chores.entries()) {
    await home.collection("chores").doc(`chore-${i}`).set(data);
  }
  const user = db().collection("users").doc(uid);
  await user.set({
    displayName: uid,
    email: `${uid}@example.com`,
    locale: "ro",
    householdIds: [householdId],
    digestTime: "08:00",
    ...profile,
  });
  const subscriptions = user.collection("pushSubscriptions");
  for (let i = 0; i < devices; i += 1) {
    await subscriptions.doc(`device-${i}`).set({
      endpoint: `https://push.example.com/${uid}/${i}`,
      keys: { p256dh: "p256dh", auth: "auth" },
      createdAt: NOW,
    });
  }
  t.after(() => db().recursiveDelete(subscriptions));
  return user;
}

// A fake push sender that records what it was asked to send.
function fakeSend(handler = () => {}) {
  const sent = [];
  const send = async (subscription, message) => {
    sent.push({ endpoint: subscription.endpoint, message });
    await handler(subscription);
  };
  return { send, sent };
}

const run = (send) =>
  runDigest({ userStore, householdStore, send, now: () => NOW });

const lastDigestDay = async (user) => (await user.get()).get("lastDigestDay");

test("runDigest sends a due member one message with today's chores, except notify never, and only once a day", async (t) => {
  const user = await seedMember(t, "digest-due", {
    chores: [
      chore("Vase", 10, "digest"),
      chore("Gunoi", 10, "push"),
      chore("Plante", 5, "never"),
    ],
  });
  const { send, sent } = fakeSend();

  await run(send);
  await run(send); // the same day: nothing more

  const mine = sent.filter(({ endpoint }) => endpoint.includes("/digest-due/"));
  assert.equal(mine.length, 1);
  assert.equal(mine[0].message.title, "2 treburi azi · 20 min");
  assert.deepEqual(mine[0].message.body.split(", ").sort(), ["Gunoi", "Vase"]);
  assert.equal(mine[0].message.url, "/today");
  assert.equal(await lastDigestDay(user), DAY);
});

test("runDigest reads the plan of the member's current household, not of the newest one (R5)", async (t) => {
  const uid = "digest-current";
  const newer = db().collection("households").doc(`${uid}-newer`);
  await newer.set({
    name: "Newer",
    timezone: ZONE,
    ownerId: uid,
    members: { [uid]: { name: uid, role: "owner" } },
    memberIds: [uid],
  });
  await newer
    .collection("chores")
    .doc("chore-0")
    .set(chore("Gunoi", 10, "digest"));
  await seedMember(t, uid, {
    profile: {
      householdIds: [`${uid}-home`, `${uid}-newer`],
      currentHouseholdId: `${uid}-home`,
    },
    chores: [chore("Vase", 10, "digest")],
  });
  const { send, sent } = fakeSend();

  await run(send);

  const mine = sent.filter(({ endpoint }) => endpoint.includes(`/${uid}/`));
  assert.equal(mine.length, 1);
  assert.equal(mine[0].message.body, "Vase");
});

test("runDigest sends nothing to an away member but marks the day; a member before their time is left alone", async (t) => {
  const away = await seedMember(t, "digest-away", {
    profile: { away: { from: DAY, to: DAY } },
    chores: [chore("Vase", 10, "digest")],
  });
  const early = await seedMember(t, "digest-early", {
    profile: { digestTime: "10:00" },
    chores: [chore("Vase", 10, "digest")],
  });
  const { send, sent } = fakeSend();

  await run(send);

  assert.deepEqual(
    sent.filter(({ endpoint }) => /\/digest-(away|early)\//.test(endpoint)),
    [],
  );
  assert.equal(await lastDigestDay(away), DAY);
  assert.equal(await lastDigestDay(early), undefined);
});

test("runDigest holds back a member inside quiet hours and leaves the day unclaimed", async (t) => {
  const quiet = await seedMember(t, "digest-quiet", {
    profile: { quietHours: { from: "08:00", to: "10:00" } },
    chores: [chore("Vase", 10, "digest")],
  });
  const { send, sent } = fakeSend();

  await run(send);

  assert.deepEqual(
    sent.filter(({ endpoint }) => endpoint.includes("/digest-quiet/")),
    [],
  );
  assert.equal(await lastDigestDay(quiet), undefined);
});

test("runDigest deletes a subscription the push service reports gone (410) and keeps one that failed otherwise (500)", async (t) => {
  t.mock.method(console, "error", () => {});
  const user = await seedMember(t, "digest-gone", {
    chores: [chore("Vase", 10, "digest")],
    devices: 2,
  });
  const fail = (statusCode) => Object.assign(new Error("push"), { statusCode });
  const { send } = fakeSend(({ endpoint }) => {
    if (endpoint.endsWith("/digest-gone/0")) {
      throw fail(410);
    }
    if (endpoint.endsWith("/digest-gone/1")) {
      throw fail(500);
    }
  });

  await run(send);

  const left = await user.collection("pushSubscriptions").get();
  assert.deepEqual(
    left.docs.map(({ id }) => id),
    ["device-1"],
  );
});
