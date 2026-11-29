export const OFFICE_TIME_ZONE = "Asia/Manila";
export const CLIENT_APPOINTMENT_MINUTES = 60;
export const CLIENT_APPOINTMENT_TIMES = Array.from({ length: 7 }, (_, index) => (
  `${String(index + 9).padStart(2, "0")}:00`
));
const MAX_APPOINTMENT_MINUTES = 480;
const MINUTE_MS = 60 * 1000;

export function getOfficeDateBounds(dateValue) {
  if (typeof dateValue !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return null;
  const [year, month, day] = dateValue.split("-").map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month - 1 || calendarDate.getUTCDate() !== day) {
    return null;
  }
  const start = new Date(`${dateValue}T00:00:00+08:00`);
  return { start, end: new Date(start.getTime() + 24 * 60 * MINUTE_MS) };
}

export function hasAppointmentOverlap(start, durationMinutes, appointments) {
  const bookingStart = new Date(start).getTime();
  const bookingEnd = bookingStart + durationMinutes * MINUTE_MS;
  return appointments.some((appointment) => {
    const existingStart = new Date(appointment.scheduledAt).getTime();
    const existingEnd = existingStart + appointment.durationMinutes * MINUTE_MS;
    return existingStart < bookingEnd && bookingStart < existingEnd;
  });
}

export function getClientAppointmentSlots(dateValue, appointments = [], now = new Date()) {
  const bounds = getOfficeDateBounds(dateValue);
  if (!bounds) return null;

  const weekday = new Date(`${dateValue}T12:00:00+08:00`).getUTCDay();
  if (weekday === 0) return [];

  return CLIENT_APPOINTMENT_TIMES.map((time) => {
    const scheduledAt = new Date(`${dateValue}T${time}:00+08:00`);
    const available = scheduledAt > now && !hasAppointmentOverlap(
      scheduledAt,
      CLIENT_APPOINTMENT_MINUTES,
      appointments,
    );
    return { time, available };
  });
}

export async function hasScheduledAppointmentConflict(Appointment, scheduledAt, durationMinutes, excludeId) {
  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationMinutes * MINUTE_MS);
  const query = {
    status: "Scheduled",
    scheduledAt: {
      $gte: new Date(start.getTime() - MAX_APPOINTMENT_MINUTES * MINUTE_MS),
      $lt: end,
    },
  };
  if (excludeId) query._id = { $ne: excludeId };

  const appointments = await Appointment.find(query).select("scheduledAt durationMinutes");
  return hasAppointmentOverlap(start, durationMinutes, appointments);
}
