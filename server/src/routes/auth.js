import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import Admin from "../models/Admin.js";
import User from "../models/User.js";
import { requireClient } from "../middleware/client-auth.js";

const router = Router();
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Try again later." },
});
const bcryptHashPattern = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
function meetsPasswordRequirements(password) {
  return password.length >= 12 &&
    Buffer.byteLength(password, "utf8") <= 72 &&
    /\d/.test(password) &&
    /[\p{P}\p{S}]/u.test(password);
}

async function verifyPassword(account, password) {
  const storedPassword = account?.passwordHash ?? account?.password;
  if (typeof storedPassword !== "string") return false;

  const isHashed = bcryptHashPattern.test(storedPassword);
  const matches = isHashed
    ? await bcrypt.compare(password, storedPassword)
    : password === storedPassword;
  if (!matches) return false;

  if (!isHashed || !account.passwordHash) {
    account.passwordHash = isHashed ? storedPassword : await bcrypt.hash(password, 12);
    account.password = undefined;
    await account.save();
  }

  return true;
}

router.post("/login", authLimit, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const admin = await Admin.findOne({ email: normalizedEmail, active: true })
      .select("+passwordHash +password");
    if (admin && await verifyPassword(admin, password)) {
      const token = jwt.sign(
        { role: "admin" },
        req.app.locals.config.jwtSecret,
        { subject: admin.id, expiresIn: "8h" },
      );
      return res.json({
        token,
        expiresIn: 28800,
        role: "admin",
        admin: { id: admin.id, email: admin.email },
      });
    }
    if (admin) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const client = await User.findOne({ email: normalizedEmail }).select("+passwordHash +password");
    if (client && await verifyPassword(client, password)) {
      const token = jwt.sign(
        { role: "client" },
        req.app.locals.config.jwtSecret,
        { subject: client.id, expiresIn: "8h" },
      );
      return res.json({
        token,
        expiresIn: 28800,
        role: "client",
        client: { id: client.id, name: client.name, company: client.company, email: client.email },
      });
    }

    return res.status(401).json({ error: "Invalid email or password." });
  } catch (error) {
    return next(error);
  }
});

router.post("/client/register", authLimit, async (req, res, next) => {
  const { name, company, email, password } = req.body ?? {};
  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
    typeof company !== "string" || !company.trim() || company.trim().length > 100 ||
    typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" || !meetsPasswordRequirements(password)
  ) {
    return res.status(400).json({
      error: "Provide a valid name, company, and email. Password must use at least 12 characters, including a number and a symbol, and no more than 72 UTF-8 bytes.",
    });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    if (await Admin.exists({ email: normalizedEmail })) {
      return res.status(409).json({ error: "An account already exists for that email." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    let user = await User.findOneAndUpdate(
      { email: normalizedEmail, passwordHash: { $exists: false } },
      { $set: { name: name.trim(), company: company.trim(), passwordHash } },
      { new: true, runValidators: true },
    );
    if (!user) {
      if (await User.exists({ email: normalizedEmail })) {
        return res.status(409).json({ error: "An account already exists for that email." });
      }
      user = await User.create({
        name: name.trim(),
        company: company.trim(),
        email: normalizedEmail,
        passwordHash,
      });
    }
    const token = jwt.sign(
      { role: "client" },
      req.app.locals.config.jwtSecret,
      { subject: user.id, expiresIn: "8h" },
    );
    return res.status(201).json({
      token,
      expiresIn: 28800,
      client: { id: user.id, name: user.name, company: user.company, email: user.email },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "An account already exists for that email." });
    }
    return next(error);
  }
});

router.post("/client/login", authLimit, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash +password");
    if (!user || !(await verifyPassword(user, password))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = jwt.sign(
      { role: "client" },
      req.app.locals.config.jwtSecret,
      { subject: user.id, expiresIn: "8h" },
    );
    return res.json({
      token,
      expiresIn: 28800,
      role: "client",
      client: { id: user.id, name: user.name, company: user.company, email: user.email },
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/client/me", requireClient, (req, res) => {
  return res.json({
    client: {
      id: req.client.id,
      name: req.client.name,
      company: req.client.company,
      email: req.client.email,
    },
  });
});

export default router;
