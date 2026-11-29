import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRouter from "./routes/auth.js";
import appointmentAvailabilityRouter from "./routes/appointment-availability.js";
import requestsRouter from "./routes/requests.js";
import quotesRouter from "./routes/quotes.js";

export function createApp(config) {
  const app = express();
  app.locals.config = config;

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", authRouter);
  app.use("/api/appointments", appointmentAvailabilityRouter);
  app.use("/api/requests", requestsRouter);
  app.use("/api/quotes", quotesRouter);

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must contain valid JSON." });
    }
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ error: "Request contains invalid data." });
    }
    console.error("API request failed:", error);
    return res.status(500).json({ error: "An unexpected server error occurred." });
  });

  return app;
}
