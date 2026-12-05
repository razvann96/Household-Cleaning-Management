// `npm run token -- <uid>`: prints an ID token of a demo user from the Auth emulator, for curl.
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config.js";
import { closeDb, getAuthClient } from "../db/firestore.js";

// The emulator accepts any API key and signs in to its default project; tests reuse this.
export async function signInEmulatorUser({ auth, uid, emulatorHost }) {
  const token = await auth.createCustomToken(uid);
  const response = await fetch(
    `http://${emulatorHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, returnSecureToken: true }),
    },
  );
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error?.message);
  }
  return body.idToken;
}

// Returns the exit code. The checks run before any SDK call, so a refused run reaches no project (DATA-7).
export async function printToken({ env, uid, log = console }) {
  if (!uid) {
    log.error("Usage: npm run token -- <uid>");
    return 1;
  }
  const emulatorHost = env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
  if (!emulatorHost) {
    log.error(
      "FIREBASE_AUTH_EMULATOR_HOST is not set: demo users go only to the emulator (DATA-7)",
    );
    return 1;
  }
  const { firebaseProjectId } = loadConfig(env);
  if (!firebaseProjectId?.startsWith("demo-")) {
    log.error(
      `FIREBASE_PROJECT_ID must start with "demo-", got "${firebaseProjectId ?? ""}"`,
    );
    return 1;
  }
  const auth = getAuthClient(firebaseProjectId);
  try {
    await auth.getUser(uid);
  } catch (error) {
    // Checked first: the emulator would create a missing user at sign-in.
    if (error.code === "auth/user-not-found") {
      log.error(`User ${uid} does not exist in the Auth emulator`);
      return 1;
    }
    throw error;
  }
  log.log(await signInEmulatorUser({ auth, uid, emulatorHost }));
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await printToken({
      env: process.env,
      uid: process.argv[2],
    });
  } catch (error) {
    console.error(error.message); // a configuration or connection mistake needs no stack trace
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}
