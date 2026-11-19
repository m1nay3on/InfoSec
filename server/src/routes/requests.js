import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import Appointment from "../models/Appointment.js";
import ConsultationRequest from "../models/ConsultationRequest.js";
import FollowUpNote from "../models/FollowUpNote.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { findOrCreateUser } from "../services/users.js";
import { validateRequest } from "../validation.js";
import appointmentsRouter from "./appointments.js";
import followUpNotesRouter from "./follow-up-notes.js";

const router = Router();
router.use("/:requestId/appointments", appointmentsRouter);
router.use("/:requestId/follow-up-notes", followUpNotesRouter);
const submissionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});

router.post("/", submissionLimit, async (req, res, next) => {
  const validation = validateRequest(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    const user = await findOrCreateUser(validation.value);
    const request = await ConsultationRequest.create({ ...validation.value, userId: user._id });
    return res.status(201).json({ request });
  } catch (error) {
    return next(error);
  }
});

router.get("/", requireAdmin, async (req, res, next) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ error: "page must be positive and limit must be between 1 and 100." });
  }

  try {
    const [requests, total] = await Promise.all([
      ConsultationRequest.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ConsultationRequest.countDocuments(),
    ]);
    return res.json({ requests, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", requireAdmin, async (req, res, next) => {
  const validation = validateRequest(req.body, { partial: true });
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    const request = await ConsultationRequest.findByIdAndUpdate(
      req.params.id,
      { $set: validation.value },
      { new: true, runValidators: true },
    );
    if (!request) {
      return res.status(404).json({ error: "Request not found." });
    }
    return res.json({ request });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const request = await ConsultationRequest.findByIdAndDelete(req.params.id);
    if (!request) {
      return res.status(404).json({ error: "Request not found." });
    }
    await Promise.all([
      Appointment.deleteMany({ consultationRequestId: request._id }),
      FollowUpNote.deleteMany({ consultationRequestId: request._id }),
    ]);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
