import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

// Only the public web configuration (SEC-6, VUE-8); env is a parameter so tests cover any mode (JS-8).
export function firebaseOptions(env) {
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
  };
}

// Development only: a production build never talks to the emulator, even if the variable is set.
export function emulatorUrl(env) {
  const host = env.VITE_FIREBASE_AUTH_EMULATOR_HOST?.trim();
  return env.DEV && host ? `http://${host}` : null;
}

// Development only, as emulatorUrl. Split at the last ":", so the host part may contain colons.
export function firestoreEmulator(env) {
  const value = env.VITE_FIRESTORE_EMULATOR_HOST?.trim();
  if (!env.DEV || !value) {
    return null;
  }
  const colon = value.lastIndexOf(":");
  return { host: value.slice(0, colon), port: Number(value.slice(colon + 1)) };
}

let app = null;
let auth = null;
let db = null;

// One app for Auth and Firestore, so the listeners send the signed-in user's token.
function firebaseApp() {
  app ??= initializeApp(firebaseOptions(import.meta.env));
  return app;
}

// Lazy: importing this module starts nothing, so specs that import the HTTP client start no SDK.
export function getAppAuth() {
  if (!auth) {
    auth = getAuth(firebaseApp());
    // Literal `import.meta.env.DEV`: Vite replaces it with `false` in a build, so the branch is dropped.
    if (import.meta.env.DEV) {
      const url = emulatorUrl(import.meta.env);
      if (url) {
        connectAuthEmulator(auth, url, { disableWarnings: true });
      }
    }
  }
  return auth;
}

// Lazy, as getAppAuth; read-only use only (SEC-12).
export function getAppDb() {
  if (!db) {
    db = getFirestore(firebaseApp());
    if (import.meta.env.DEV) {
      const emulator = firestoreEmulator(import.meta.env);
      if (emulator) {
        connectFirestoreEmulator(db, emulator.host, emulator.port);
      }
    }
  }
  return db;
}
