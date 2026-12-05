// Writes the demo households to the emulator; generated data never goes to a real project (DATA-7).
import catalog from "../catalog/catalog.json" with { type: "json" };
import ro from "../../../web/src/i18n/locales/catalog/ro.json" with { type: "json" };
import { loadConfig } from "../config.js";
import { getAuthClient } from "../db/firestore.js";
import { createHouseholdStore } from "../db/households.js";
import { createUserStore } from "../db/users.js";
import { generateDemoHouseholds } from "./households.js";

// Returns the exit code. All checks run before getDb, so a refused run opens no connection and writes nothing.
export async function seedDemo({ env, now = new Date(), log = console }) {
  if (!env.FIRESTORE_EMULATOR_HOST?.trim()) {
    log.error(
      "FIRESTORE_EMULATOR_HOST is not set: demo data goes only to the emulator (DATA-7)",
    );
    return 1;
  }
  const { firebaseProjectId } = loadConfig(env);
  // Only demo- projects are emulator-only: the emulator never reaches a real project with that prefix.
  if (!firebaseProjectId?.startsWith("demo-")) {
    log.error(
      `FIREBASE_PROJECT_ID must start with "demo-", got "${firebaseProjectId ?? ""}"`,
    );
    return 1;
  }
  if (!env.FIREBASE_AUTH_EMULATOR_HOST?.trim()) {
    log.error(
      "FIREBASE_AUTH_EMULATOR_HOST is not set: demo users go only to the emulator (DATA-7)",
    );
    return 1;
  }
  const store = createHouseholdStore(firebaseProjectId);
  const userStore = createUserStore(firebaseProjectId);
  const auth = getAuthClient(firebaseProjectId);
  const demos = generateDemoHouseholds({ catalog, names: ro.catalog, now });
  for (const demo of demos) {
    const counts = await store.replaceHousehold(demo);
    const members = Object.entries(demo.household.members);
    for (const [uid, { name }] of members) {
      const email = `${uid}@example.com`;
      await saveAuthUser(auth, { uid, displayName: name, email });
      await userStore.saveProfile(uid, {
        displayName: name,
        email,
        householdIds: [demo.id],
      });
    }
    log.log(
      `${demo.id}: ${counts.rooms} rooms, ${counts.chores} chores, ${counts.completions} completions, ${members.length} members`,
    );
  }
  return 0;
}

// Update first and create only a missing user, so a second run keeps one user per uid.
async function saveAuthUser(auth, { uid, displayName, email }) {
  try {
    await auth.updateUser(uid, { displayName, email });
  } catch (error) {
    if (error.code !== "auth/user-not-found") {
      throw error;
    }
    await auth.createUser({ uid, displayName, email });
  }
}
