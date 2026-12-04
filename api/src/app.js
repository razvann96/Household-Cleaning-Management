import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { createCatalogStore } from "./db/catalog.js";
import { pingDatabase } from "./db/firestore.js";
import { createHouseholdStore } from "./db/households.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { createCatalogRouter } from "./routes/catalog.js";
import { createHealthRouter } from "./routes/health.js";
import { createHouseholdsRouter } from "./routes/households.js";

const READY_TIMEOUT_MS = 3000;

// checkDatabase, readyTimeoutMs, householdStore and now exist for tests; the server passes only the project ID.
export function createApp({
  logRequests = true,
  firebaseProjectId = null,
  checkDatabase = () => pingDatabase(firebaseProjectId),
  readyTimeoutMs = READY_TIMEOUT_MS,
  householdStore = createHouseholdStore(firebaseProjectId),
  now = () => new Date(),
} = {}) {
  const app = express();

  // First, so that 404, 413 and 500 responses carry the security headers too.
  app.use(helmet());
  if (logRequests) {
    app.use(morgan("dev"));
  }
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/health", createHealthRouter({ checkDatabase, readyTimeoutMs }));
  app.use(
    "/api/catalog",
    createCatalogRouter({
      catalogStore: createCatalogStore(firebaseProjectId),
    }),
  );
  app.use("/api/households", createHouseholdsRouter({ householdStore, now }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
