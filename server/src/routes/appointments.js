import { Router } from "express";
import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import ConsultationRequest from "../models/ConsultationRequest.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { validateAppointment } from "../validation.js";
import { hasScheduledAppointmentConflict } from "../services/appointment-availability.js";
import { sendBookingEmails } from "../services/booking-email.js";

const router = Router({ mergeParams: true });
router.use(requireAdmin);

async function findConsultationRequest(requestId) {
  if (!mongoose.isValidObjectId(requestId)) {
    return null;
  }
  return ConsultationRequest.findById(requestId);
}

router.get("/", async (req, res, next) => {
  try {
    if (!(await findConsultationRequest(req.params.requestId))) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const appointments = await Appointment.find({ consultationRequestId: req.params.requestId })
      .sort({ scheduledAt: 1 });
    return res.json({ appointments });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (req, res, next) => {
  const validation = validateAppointment(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    const request = await findConsultationRequest(req.params.requestId);
    if (!request) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const scheduledAt = validation.value.scheduledAt;
    const durationMinutes = validation.value.durationMinutes ?? 60;
    if ((validation.value.status ?? "Scheduled") === "Scheduled" &&
      await hasScheduledAppointmentConflict(Appointment, scheduledAt, durationMinutes)) {
      return res.status(409).json({ error: "That appointment time overlaps an existing booking." });
    }
    try {
      const appointment = await Appointment.create({
        ...validation.value,
        consultationRequestId: req.params.requestId,
        createdBy: req.admin._id,
      });
      const emailDelivery = appointment.status === "Scheduled"
        ? await sendBookingEmails(req.app.locals.config.email, request, appointment)
        : null;
      return res.status(201).json({ appointment, emailDelivery });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: "That appointment time overlaps an existing booking." });
      }
      throw error;
    }
  } catch (error) {
    return next(error);
  }
});

router.patch("/:appointmentId", async (req, res, next) => {
  const validation = validateAppointment(req.body, { partial: true });
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    const current = await Appointment.findOne({
      _id: req.params.appointmentId,
      consultationRequestId: req.params.requestId,
    });
    if (!current) {
      return res.status(404).json({ error: "Appointment not found for this consultation request." });
    }
    const nextStatus = validation.value.status ?? current.status;
    const nextScheduledAt = validation.value.scheduledAt ?? current.scheduledAt;
    const nextDuration = validation.value.durationMinutes ?? current.durationMinutes;
    const schedulingChanged = Object.hasOwn(validation.value, "scheduledAt") ||
      Object.hasOwn(validation.value, "durationMinutes") || validation.value.status === "Scheduled";
    if (schedulingChanged && nextStatus === "Scheduled" && await hasScheduledAppointmentConflict(
      Appointment,
      nextScheduledAt,
      nextDuration,
      current._id,
    )) {
      return res.status(409).json({ error: "That appointment time overlaps an existing booking." });
    }

    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.appointmentId, consultationRequestId: req.params.requestId },
      { $set: validation.value },
      { new: true, runValidators: true },
    );
    if (!appointment) {
      return res.status(404).json({ error: "Appointment not found for this consultation request." });
    }
    return res.json({ appointment });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "That appointment time overlaps an existing booking." });
    }
    return next(error);
  }
});

router.delete("/:appointmentId", async (req, res, next) => {
  try {
    const appointment = await Appointment.findOneAndDelete({
      _id: req.params.appointmentId,
      consultationRequestId: req.params.requestId,
    });
    if (!appointment) {
      return res.status(404).json({ error: "Appointment not found for this consultation request." });
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
