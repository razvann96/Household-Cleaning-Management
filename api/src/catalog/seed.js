// Writes the catalog to the project in the environment: the emulator with the development .env.
// Reference data the product needs, not demo data (DATA-7); a second run gives the same documents.
import { loadConfig } from "../config.js";
import { createCatalogStore } from "../db/catalog.js";
import { closeDb } from "../db/firestore.js";
import catalog from "./catalog.json" with { type: "json" };

try {
  const { firebaseProjectId } = loadConfig(process.env);
  if (!firebaseProjectId) {
    throw new Error("FIREBASE_PROJECT_ID is not set");
  }
  // The project comes first, so a run against a real project is visible before it writes.
  console.log(`Writing the catalog to project ${firebaseProjectId}`);
  const counts = await createCatalogStore(firebaseProjectId).write(catalog);
  console.log(
    `${counts.roomTypes} room types, ${counts.appliances} appliances, ` +
      `${counts.actions} actions, ${counts.chores} chores, ${counts.templates} templates`,
  );
} catch (error) {
  console.error(error.message); // a configuration or connection mistake needs no stack trace
  process.exitCode = 1;
} finally {
  await closeDb();
}
