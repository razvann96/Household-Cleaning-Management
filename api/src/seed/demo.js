// Writes the demo households to the emulator; generated data never goes to a real project (DATA-7).
import catalog from "../catalog/catalog.json" with { type: "json" };
import ro from "../../../web/src/i18n/locales/catalog/ro.json" with { type: "json" };
import { loadConfig } from "../config.js";
import { createHouseholdStore } from "../db/households.js";
import { generateDemoHouseholds } from "./households.js";

// Returns the exit code. Both checks run before getDb, so a refused run opens no connection and writes nothing.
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
  const store = createHouseholdStore(firebaseProjectId);
  const demos = generateDemoHouseholds({ catalog, names: ro.catalog, now });
  for (const demo of demos) {
    const counts = await store.replaceHousehold(demo);
    log.log(
      `${demo.id}: ${counts.rooms} rooms, ${counts.chores} chores, ${counts.completions} completions`,
    );
  }
  return 0;
}
