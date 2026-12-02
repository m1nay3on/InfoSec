import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import Appointment from "../models/Appointment.js";
import ConsultationRequest from "../models/ConsultationRequest.js";
import FollowUpNote from "../models/FollowUpNote.js";
import Quote from "../models/Quote.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { findOrCreateUser } from "../services/users.js";
import { validateAppointment, validateRequest } from "../validation.js";
import { hasScheduledAppointmentConflict } from "../services/appointment-availability.js";
import { requireClient } from "../middleware/client-auth.js";
import { sendBookingEmails } from "../services/booking-email.js";
import appointmentsRouter from "./appointments.js";
import followUpNotesRouter from "./follow-up-notes.js";
import requestQuotesRouter from "./request-quotes.js";

const router = Router();
router.use("/:requestId/appointments", appointmentsRouter);
router.use("/:requestId/follow-up-notes", followUpNotesRouter);
router.use("/:requestId/quotes", requestQuotesRouter);
const submissionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});

router.get("/mine", requireClient, async (req, res, next) => {
  try {
    const requests = await ConsultationRequest.find({ userId: req.client._id }).sort({ createdAt: -1 });
    const requestIds = requests.map((request) => request._id);
    const appointments = requestIds.length
      ? await Appointment.find({ consultationRequestId: { $in: requestIds } }).sort({ scheduledAt: 1 })
      : [];
    const appointmentsByRequest = new Map();
    for (const appointment of appointments) {
      const key = appointment.consultationRequestId.toString();
      const list = appointmentsByRequest.get(key) || [];
      list.push({
        id: appointment.id,
        scheduledAt: appointment.scheduledAt,
        durationMinutes: appointment.durationMinutes,
        status: appointment.status,
        location: appointment.location,
      });
      appointmentsByRequest.set(key, list);
    }

    return res.json({
      requests: requests.map((request) => {
        const serialized = request.toJSON();
        return {
          ...serialized,
          appointments: appointmentsByRequest.get(serialized.id) || [],
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/client", submissionLimit, requireClient, async (req, res, next) => {
  const { scheduledAt, ...requestInput } = req.body ?? {};
  const requestValidation = validateRequest(requestInput);
  if (requestValidation.error) {
    return res.status(400).json({ error: requestValidation.error });
  }
  const appointmentValidation = validateAppointment({ scheduledAt }, { officeHours: true });
  if (appointmentValidation.error) {
    return res.status(400).json({ error: appointmentValidation.error });
  }

  try {
    const start = appointmentValidation.value.scheduledAt;
    if (await hasScheduledAppointmentConflict(Appointment, start, 60)) {
      return res.status(409).json({ error: "That appointment time is already booked. Please choose another time." });
    }

    let request;
    let appointment;
    try {
      request = await ConsultationRequest.create({
        ...requestValidation.value,
        userId: req.client._id,
        status: "Scheduled",
      });
      appointment = await Appointment.create({
        ...appointmentValidation.value,
        consultationRequestId: request._id,
        bookedBy: req.client._id,
      });
    } catch (error) {
      if (request) {
        try {
          await ConsultationRequest.deleteOne({ _id: request._id });
        } catch (cleanupError) {
          return next(cleanupError);
        }
      }
      if (error.code === 11000) {
        return res.status(409).json({ error: "That appointment time was just booked. Please choose another time." });
      }
      return next(error);
    }

    const emailDelivery = await sendBookingEmails(req.app.locals.config.email, request, appointment);
    return res.status(201).json({ request, appointment, emailDelivery });
  } catch (error) {
    return next(error);
  }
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
    const requestIds = requests.map((request) => request._id);
    const quotes = requestIds.length
      ? await Quote.find({ requestId: { $in: requestIds } }).sort({ createdAt: -1 })
      : [];
    const latestQuotes = new Map();
    for (const quote of quotes) {
      const requestId = quote.requestId.toString();
      if (!latestQuotes.has(requestId)) {
        const serialized = quote.toJSON();
        if (serialized.status === "Sent" && new Date(serialized.validUntil).getTime() < Date.now()) {
          serialized.status = "Expired";
        }
        latestQuotes.set(requestId, serialized);
      }
    }
    return res.json({
      requests: requests.map((request) => ({
        ...request.toJSON(),
        latestQuote: latestQuotes.get(request.id) || null,
      })),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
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
      Quote.deleteMany({ requestId: request._id }),
    ]);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
