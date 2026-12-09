// End-to-end smoke test (TEST-1). `npm run test:e2e` starts the emulators of the demo project in
// memory and runs Playwright inside them; Playwright starts the API and the Vite dev server with
// an explicit environment, so neither api/.env nor web/.env.local is used.
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// The emulator hosts from firebase.json, not from the environment.
const EMULATORS = {
  auth: "127.0.0.1:9099",
  firestore: "127.0.0.1:8080",
  storage: "127.0.0.1:9199",
};
const PROJECT = "demo-household-cleaning";
const SERVER_START_TIMEOUT_MS = 120_000; // a cold Vite start

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://localhost:5173",
    locale: "ro-RO",
    timezoneId: "Europe/Bucharest",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // The catalog first, then the API; `node` directly, so api/.env is never loaded.
      command: "node src/catalog/seed.js && node src/server.js",
      cwd: path.resolve(import.meta.dirname, "../api"),
      url: "http://localhost:3000/api/health",
      reuseExistingServer: false, // a running API fails the run instead of being reused
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        PORT: "3000",
        FIREBASE_PROJECT_ID: PROJECT,
        FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
        FIRESTORE_EMULATOR_HOST: EMULATORS.firestore,
        FIREBASE_AUTH_EMULATOR_HOST: EMULATORS.auth,
        FIREBASE_STORAGE_EMULATOR_HOST: EMULATORS.storage,
        GOOGLE_APPLICATION_CREDENTIALS: "",
      },
    },
    {
      // Vite dev: the emulator hooks exist only in DEV; the process environment wins over .env.local.
      command: "npm run dev -- --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        VITE_FIREBASE_API_KEY: "demo-key",
        VITE_FIREBASE_AUTH_DOMAIN: `${PROJECT}.firebaseapp.com`,
        VITE_FIREBASE_PROJECT_ID: PROJECT,
        // The same site as the app (localhost): headless Chromium stalls the emulator's helper
        // iframe when it is cross-site (127.0.0.1), and the popup sign-in never completes.
        VITE_FIREBASE_AUTH_EMULATOR_HOST: "localhost:9099",
        VITE_FIRESTORE_EMULATOR_HOST: EMULATORS.firestore,
      },
    },
  ],
});
