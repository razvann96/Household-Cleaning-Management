import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// Allowed document IDs: a decoded `/` would read another path (SEC-9).
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

let app;
let db;

// Lazy, so the API and its liveness check start without any Firebase configuration.
// Credentials come from GOOGLE_APPLICATION_CREDENTIALS; FIRESTORE_EMULATOR_HOST and
// FIREBASE_AUTH_EMULATOR_HOST select the emulators.
function getApp(projectId) {
  // Before the cache: an app without a project ID never gets a database another app opened.
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not set");
  }
  app ??= initializeApp({ projectId });
  return app;
}

export function getDb(projectId) {
  const firebaseApp = getApp(projectId); // first, so the project-ID check runs even when db is cached
  db ??= getFirestore(firebaseApp);
  return db;
}

// From the same app as the database (DATA-4); closeDb closes both.
export const getAuthClient = (projectId) => getAuth(getApp(projectId));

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
