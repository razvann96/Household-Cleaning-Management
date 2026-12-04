// Entry point of `npm run seed`: the demo households in the emulator of the development .env.
import { closeDb } from "../db/firestore.js";
import { seedDemo } from "./demo.js";

try {
  process.exitCode = await seedDemo({ env: process.env });
} catch (error) {
  console.error(error.message); // a configuration or connection mistake needs no stack trace
  process.exitCode = 1;
} finally {
  await closeDb();
}
