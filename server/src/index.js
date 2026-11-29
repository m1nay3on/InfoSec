import mongoose from "mongoose";
import { createApp } from "./app.js";
import { getConfig } from "./config.js";
import { initializeDatabase } from "./initialize-database.js";

const config = getConfig();

try {
  await mongoose.connect(config.mongoUri);
  await initializeDatabase();
  const app = createApp(config);
  const server = app.listen(config.port, () => {
    console.log(`SecureStart API listening on port ${config.port}.`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received; closing server.`);
    server.close(async (error) => {
      await mongoose.disconnect();
      process.exit(error ? 1 : 0);
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
} catch (error) {
  console.error("Could not start SecureStart API:", error.message);
  process.exitCode = 1;
}
