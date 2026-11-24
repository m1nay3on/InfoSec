import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { getConfig } from "./config.js";
import Admin from "./models/Admin.js";
import User from "./models/User.js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run create-admin -- admin@example.com");
  process.exit(1);
}

const prompt = createInterface({ input: stdin, output: stdout });
try {
  const password = await prompt.question("Admin password (minimum 12 characters): ");
  if (password.length < 12) {
    throw new Error("Admin password must be at least 12 characters long.");
  }

  const config = getConfig();
  await mongoose.connect(config.mongoUri);
  if (await Admin.exists({ email }) || await User.exists({ email })) {
    throw new Error(`An account already exists for ${email}.`);
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await Admin.create({ email, passwordHash });
  console.log(`Admin account created for ${email}.`);
} catch (error) {
  console.error("Could not create admin:", error.message);
  process.exitCode = 1;
} finally {
  prompt.close();
  await mongoose.disconnect();
}
