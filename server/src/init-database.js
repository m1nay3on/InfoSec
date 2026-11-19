import mongoose from "mongoose";
import { getConfig } from "./config.js";
import { initializeDatabase } from "./initialize-database.js";

try {
  const config = getConfig();
  await mongoose.connect(config.mongoUri);
  await initializeDatabase();
  console.log(
    "MongoDB collections and indexes are ready: admins, users, consultationrequests, appointments, followupnotes.",
  );
} catch (error) {
  console.error("Could not initialize MongoDB:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
