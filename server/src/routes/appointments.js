import { Router } from "express";
import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import ConsultationRequest from "../models/ConsultationRequest.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { validateAppointment } from "../validation.js";

const router = Router({ mergeParams: true });
router.use(requireAdmin);

async function findConsultationRequest(requestId) {
  if (!mongoose.isValidObjectId(requestId)) {
    return null;
  }
  return ConsultationRequest.findById(requestId).select("_id");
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
    if (!(await findConsultationRequest(req.params.requestId))) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const appointment = await Appointment.create({
      ...validation.value,
      consultationRequestId: req.params.requestId,
      createdBy: req.admin._id,
    });
    return res.status(201).json({ appointment });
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
