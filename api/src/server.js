import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createHouseholdStore } from "./db/households.js";
import { createUserStore } from "./db/users.js";
import {
  createPushSender,
  runDigest,
  startDigestScheduler,
} from "./digest/run.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error.message); // a configuration mistake needs no stack trace
  process.exit(1);
}

// Module level: the signal handler below needs the binding when the scheduler is off.
let stopDigest;
if (config.digestScheduler) {
  try {
    const send = createPushSender(config.push);
    const userStore = createUserStore(config.firebaseProjectId);
    const householdStore = createHouseholdStore(config.firebaseProjectId);
    stopDigest = startDigestScheduler(() =>
      runDigest({ userStore, householdStore, send, now: () => new Date() }),
    );
  } catch (error) {
    console.error(error.message); // bad VAPID keys are a configuration mistake: no stack trace
    process.exit(1);
  }
  console.log("Daily digest scheduler on");
}

const app = createApp({
  firebaseProjectId: config.firebaseProjectId,
  storageBucket: config.storageBucket,
  pushPublicKey: config.push?.publicKey ?? null,
});
const server = app.listen(config.port, (error) => {
  if (error) {
    console.error(`Could not listen on port ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${config.port}/api`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  // once: a second Ctrl+C gets Node's default behavior and ends the process at once.
  process.once(signal, () => {
    console.log(`${signal} received, shutting down`);
    stopDigest?.();
    server.close(() => process.exit(0)); // Node 19+ also closes idle keep-alive connections
    // A request that never finishes must not keep the process alive.
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  });
}
