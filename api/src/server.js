import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error.message); // a configuration mistake needs no stack trace
  process.exit(1);
}

const app = createApp({
  firebaseProjectId: config.firebaseProjectId,
  storageBucket: config.storageBucket,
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
    server.close(() => process.exit(0)); // Node 19+ also closes idle keep-alive connections
    // A request that never finishes must not keep the process alive.
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  });
}
