import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";

export async function requireAdmin(req, res, next) {
  const authorization = req.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const payload = jwt.verify(authorization.slice(7), req.app.locals.config.jwtSecret);
    if (typeof payload !== "object" || payload.role !== "admin" || !payload.sub) {
      return res.status(403).json({ error: "Administrator access required." });
    }

    const admin = await Admin.findOne({ _id: payload.sub, active: true }).select("_id email");
    if (!admin) {
      return res.status(401).json({ error: "Administrator account is unavailable." });
    }

    req.admin = admin;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Invalid or expired authentication token." });
    }
    return next(error);
  }
}
