import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  setLogLevel,
  where,
} from "firebase/firestore";

// The SDK warns on every denied write; the assertions already check the denials.
setLogLevel("error");

// The browser's view of the data: firestore.rules as the emulator (FIRESTORE_EMULATOR_HOST) applies them.
const MEMBER = "rules-member";
const STRANGER = "rules-stranger";
const householdId = `rules-${randomUUID()}`;
const since = new Date("2026-12-06T10:00:00Z");
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-household-cleaning",
    firestore: {
      rules: readFileSync(
        new URL("../../firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
  // Its own household (TEST-4); never clearFirestore(): other test files share the emulator project.
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const household = `households/${householdId}`;
    await setDoc(doc(db, household), { memberIds: [MEMBER] });
    await setDoc(doc(db, `${household}/chores/c1`), { title: "Wipe the hob" });
    await setDoc(doc(db, `${household}/completions/c1--2026-12-07`), {
      doneAt: new Date("2026-12-07T08:00:00Z"),
    });
    await setDoc(doc(db, `${household}/rooms/r1`), { name: "Kitchen" });
    await setDoc(doc(db, `${household}/stats/2026-12`), { done: 1 });
    await setDoc(doc(db, `users/${MEMBER}`), { householdIds: [householdId] });
  });
});

after(() => testEnv.cleanup());

const dbOf = (uid) =>
  uid
    ? testEnv.authenticatedContext(uid).firestore()
    : testEnv.unauthenticatedContext().firestore();
// The same queries as web/src/householdListener.js.
const chores = (db) =>
  getDocs(collection(db, "households", householdId, "chores"));
const completions = (db) =>
  getDocs(
    query(
      collection(db, "households", householdId, "completions"),
      where("doneAt", ">=", since),
    ),
  );

test("firestore.rules let a member get a chore, list the chores and query the completions since a day", async () => {
  const db = dbOf(MEMBER);

  await assertSucceeds(getDoc(doc(db, `households/${householdId}/chores/c1`)));
  const choresAnswer = await assertSucceeds(chores(db));
  const completionsAnswer = await assertSucceeds(completions(db));

  assert.equal(choresAnswer.size, 1);
  assert.equal(completionsAnswer.size, 1);
});

test("firestore.rules deny the chores and completions to a non-member and to a signed-out user", async () => {
  for (const db of [dbOf(STRANGER), dbOf(null)]) {
    await assertFails(chores(db));
    await assertFails(completions(db));
  }
});

test("firestore.rules deny a member every write and every other path", async () => {
  const db = dbOf(MEMBER);
  const household = `households/${householdId}`;

  await assertFails(setDoc(doc(db, `${household}/chores/c1`), { title: "x" }));
  await assertFails(
    setDoc(doc(db, `${household}/completions/c1--2026-12-08`), {
      doneAt: new Date(),
    }),
  );
  for (const path of [
    household,
    `${household}/stats/2026-12`,
    `users/${MEMBER}`,
    `catalogRoomTypes/${householdId}`, // not seeded: other test files share the catalog
  ]) {
    await assertFails(getDoc(doc(db, path)));
  }
});

// The same list as the rooms listener of web/src/householdListener.js (Rooms, Room, All chores).
const rooms = (db) =>
  getDocs(collection(db, "households", householdId, "rooms"));

test("firestore.rules let a member get and list the rooms, deny them to others and deny a member every room write", async () => {
  const member = dbOf(MEMBER);
  const room = `households/${householdId}/rooms/r1`;

  await assertSucceeds(getDoc(doc(member, room)));
  const answer = await assertSucceeds(rooms(member));
  assert.equal(answer.size, 1);
  await assertFails(setDoc(doc(member, room), { name: "x" }));

  for (const db of [dbOf(STRANGER), dbOf(null)]) {
    await assertFails(rooms(db));
  }
});
