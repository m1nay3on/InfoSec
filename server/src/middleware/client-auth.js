import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireClient(req, res, next) {
  const authorization = req.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const payload = jwt.verify(authorization.slice(7), req.app.locals.config.jwtSecret);
    if (typeof payload !== "object" || payload.role !== "client" || !payload.sub) {
      return res.status(403).json({ error: "Client access required." });
    }

    const client = await User.findById(payload.sub).select("_id email name company");
    if (!client) {
      return res.status(401).json({ error: "Client account is unavailable." });
    }

    req.client = client;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Invalid or expired authentication token." });
    }
    return next(error);
  }
}
