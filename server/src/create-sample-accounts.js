import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { getConfig } from "./config.js";
import { initializeDatabase } from "./initialize-database.js";
import Admin from "./models/Admin.js";
import User from "./models/User.js";

const adminEmail = "admin@securestart.demo";
const client = {
  name: "Taylor Sample",
  company: "Example Studio",
  email: "mongodb-modeling-demo@example.com",
};
const prompt = createInterface({ input: stdin, output: stdout });

try {
  const adminPassword = await prompt.question("Sample admin password (minimum 12 characters): ");
  const clientPassword = await prompt.question("Sample client password (minimum 12 characters): ");
  if (adminPassword.length < 12 || Buffer.byteLength(adminPassword, "utf8") > 72) {
    throw new Error("Sample admin password must be between 12 and 72 UTF-8 bytes.");
  }
  if (clientPassword.length < 12 || Buffer.byteLength(clientPassword, "utf8") > 72) {
    throw new Error("Sample client password must be between 12 and 72 UTF-8 bytes.");
  }

  const config = getConfig();
  await mongoose.connect(config.mongoUri);
  await initializeDatabase();

  if (await Admin.exists({ email: adminEmail }) || await User.exists({ email: adminEmail })) {
    throw new Error(`A sample admin already exists for ${adminEmail}.`);
  }
  if (await Admin.exists({ email: client.email })) {
    throw new Error(`An admin account already exists for ${client.email}.`);
  }
  const existingClient = await User.findOne({ email: client.email }).select("+passwordHash");
  if (existingClient?.passwordHash) {
    throw new Error(`A client account already exists for ${client.email}.`);
  }

  const [adminPasswordHash, clientPasswordHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(clientPassword, 12),
  ]);
  await Admin.create({ email: adminEmail, passwordHash: adminPasswordHash });
  if (existingClient) {
    existingClient.set({ ...client, passwordHash: clientPasswordHash });
    await existingClient.save();
  } else {
    await User.create({ ...client, passwordHash: clientPasswordHash });
  }
  console.log(`Sample accounts created: ${adminEmail} and ${client.email}.`);
} catch (error) {
  console.error("Could not create sample accounts:", error.message);
  process.exitCode = 1;
} finally {
  prompt.close();
  await mongoose.disconnect();
}
