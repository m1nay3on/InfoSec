import { Router } from "express";
import Appointment from "../models/Appointment.js";
import {
  CLIENT_APPOINTMENT_MINUTES,
  OFFICE_TIME_ZONE,
  getClientAppointmentSlots,
  getOfficeDateBounds,
} from "../services/appointment-availability.js";

const router = Router();

router.get("/availability", async (req, res, next) => {
  const { date } = req.query;
  const bounds = getOfficeDateBounds(date);
  if (!bounds) {
    return res.status(400).json({ error: "date must be a valid calendar date in YYYY-MM-DD format." });
  }

  try {
    const appointments = await Appointment.find({
      status: "Scheduled",
      scheduledAt: {
        $gte: new Date(bounds.start.getTime() - 8 * 60 * 60 * 1000),
        $lt: bounds.end,
      },
    }).select("scheduledAt durationMinutes");
    const slots = getClientAppointmentSlots(date, appointments);
    return res.json({
      date,
      timeZone: OFFICE_TIME_ZONE,
      durationMinutes: CLIENT_APPOINTMENT_MINUTES,
      slots,
      message: slots.length === 0 ? "Appointments are available Monday through Saturday only." : undefined,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
