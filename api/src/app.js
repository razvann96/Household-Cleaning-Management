import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { createCatalogStore } from "./db/catalog.js";
import { pingDatabase } from "./db/firestore.js";
import { createHouseholdStore } from "./db/households.js";
import { createInviteStore } from "./db/invites.js";
import { createPhotoStore } from "./db/photos.js";
import { createUserStore } from "./db/users.js";
import { redactInviteUrl } from "./invites.js";
import { authenticate } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { createCatalogRouter } from "./routes/catalog.js";
import { createHealthRouter } from "./routes/health.js";
import { createHouseholdsRouter } from "./routes/households.js";
import { createInvitesRouter } from "./routes/invites.js";
import { createMeRouter } from "./routes/me.js";

const READY_TIMEOUT_MS = 3000;

// The fields of morgan's "dev" format, without colours, with invite tokens replaced (SEC-10).
morgan.token("safe-url", (req) => redactInviteUrl(req.originalUrl));
const LOG_FORMAT =
  ":method :safe-url :status :response-time ms - :res[content-length]";

// checkDatabase, readyTimeoutMs, the stores and now exist for tests; the server passes only the
// project ID and the bucket name.
export function createApp({
  logRequests = true,
  firebaseProjectId = null,
  storageBucket = null,
  checkDatabase = () => pingDatabase(firebaseProjectId),
  readyTimeoutMs = READY_TIMEOUT_MS,
  householdStore = createHouseholdStore(firebaseProjectId),
  userStore = createUserStore(firebaseProjectId),
  inviteStore = createInviteStore(firebaseProjectId),
  photoStore = createPhotoStore(firebaseProjectId, storageBucket),
  now = () => new Date(),
} = {}) {
  const app = express();
  const requireAuth = authenticate({ projectId: firebaseProjectId });

  // First, so that 404, 413 and 500 responses carry the security headers too.
  app.use(helmet());
  if (logRequests) {
    app.use(morgan(LOG_FORMAT));
  }
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/health", createHealthRouter({ checkDatabase, readyTimeoutMs }));
  app.use(
    "/api/catalog",
    createCatalogRouter({
      catalogStore: createCatalogStore(firebaseProjectId),
    }),
  );
  app.use(
    "/api/me",
    requireAuth,
    createMeRouter({ userStore, householdStore, inviteStore, now }),
  );
  // authenticate first, so a request without a valid token gets 401 before any household read.
  app.use(
    "/api/households",
    requireAuth,
    createHouseholdsRouter({
      householdStore,
      userStore,
      inviteStore,
      photoStore,
      now,
    }),
  );
  app.use(
    "/api/invites",
    requireAuth,
    createInvitesRouter({ inviteStore, now }),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
