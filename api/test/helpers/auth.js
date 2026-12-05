// Test users and their ID tokens from the Auth emulator (TEST-5). Token-using files use the emulator's
// default project (GCLOUD_PROJECT), because the emulator signs every user in to that project.
import { getAuthClient } from "../../src/db/firestore.js";
import { signInEmulatorUser } from "../../src/seed/token.js";

export const PID = process.env.GCLOUD_PROJECT;

// Creates the user, or updates it when an earlier run left it in the emulator.
export async function createTestUser(projectId, { uid, displayName, email }) {
  const auth = getAuthClient(projectId);
  try {
    await auth.updateUser(uid, { displayName, email });
  } catch (error) {
    if (error.code !== "auth/user-not-found") {
      throw error;
    }
    await auth.createUser({ uid, displayName, email });
  }
}

export const idTokenFor = (uid) =>
  signInEmulatorUser({
    auth: getAuthClient(PID),
    uid,
    emulatorHost: process.env.FIREBASE_AUTH_EMULATOR_HOST,
  });
