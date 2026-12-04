import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

let app;
let db;

// Lazy, so the API and its liveness check start without any Firebase configuration.
// Credentials come from GOOGLE_APPLICATION_CREDENTIALS; FIRESTORE_EMULATOR_HOST selects the emulator.
export function getDb(projectId) {
  // Before the cache: an app without a project ID never gets a database another app opened.
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not set");
  }
  if (!db) {
    app = initializeApp({ projectId });
    db = getFirestore(app);
  }
  return db;
}

// Lists the root collections: cheap, and needs no document to exist.
export async function pingDatabase(projectId) {
  await getDb(projectId).listCollections();
}

// An open Firestore client keeps the process alive; tests close it when they finish.
export async function closeDb() {
  if (app) {
    await deleteApp(app);
    app = undefined;
    db = undefined;
  }
}
