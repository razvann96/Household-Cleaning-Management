import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler, notFound } from "./middleware/errors.js";
import { healthRouter } from "./routes/health.js";

export function createApp({ logRequests = true } = {}) {
  const app = express();

  // First, so that 404, 413 and 500 responses carry the security headers too.
  app.use(helmet());
  if (logRequests) {
    app.use(morgan("dev"));
  }
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/health", healthRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
