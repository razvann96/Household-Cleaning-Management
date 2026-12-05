import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";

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

let auth = null;

// Lazy: importing this module starts nothing, so specs that import the HTTP client start no SDK.
export function getAppAuth() {
  if (!auth) {
    auth = getAuth(initializeApp(firebaseOptions(import.meta.env)));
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
