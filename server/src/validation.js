import { REQUEST_STATUSES, SERVICES } from "./models/ConsultationRequest.js";
import { APPOINTMENT_STATUSES } from "./models/Appointment.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUEST_FIELDS = ["name", "company", "email", "service", "message"];
const APPOINTMENT_FIELDS = ["scheduledAt", "durationMinutes", "status", "location", "meetingLink"];
const OFFICE_TIME_ZONE = "Asia/Manila";

export function validateOfficeHours(scheduledAt, durationMinutes = 60) {
  const date = scheduledAt instanceof Date ? scheduledAt : new Date(scheduledAt);
  if (!Number.isFinite(date.getTime())) {
    return { error: "scheduledAt must be a valid date and time." };
  }
  if (date.getTime() <= Date.now()) {
    return { error: "Appointment times must be in the future." };
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: OFFICE_TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const hour = Number(values.hour);
  const minute = Number(values.minute);
  const weekday = values.weekday;
  const startMinute = hour * 60 + minute;
  const closeMinute = 16 * 60;

  if (weekday === "Sun") {
    return { error: "Appointments are only available Monday through Saturday (Asia/Manila)." };
  }
  if (minute !== 0 || hour < 9 || startMinute + durationMinutes > closeMinute) {
    return { error: "Choose an hourly appointment from 9:00 AM to 3:00 PM, Monday through Saturday (Asia/Manila)." };
  }

  return { value: date };
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function validateRequest(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Request body must be an object." };
  }

  const result = {};
  const fields = partial ? [...REQUEST_FIELDS, "status"] : REQUEST_FIELDS;
  const unsupportedField = Object.keys(input).find((field) => !fields.includes(field));
  if (unsupportedField) {
    return { error: `${unsupportedField} is not a supported field.` };
  }

  for (const field of fields) {
    if (!Object.hasOwn(input, field)) {
      if (!partial && field !== "message") {
        return { error: `${field} is required.` };
      }
      continue;
    }

    const value = input[field];
    if (typeof value !== "string") {
      return { error: `${field} must be a string.` };
    }
    const normalized = value.trim();

    if (field === "name" || field === "company") {
      if (!normalized || normalized.length > 100) {
        return { error: `${field} must be between 1 and 100 characters.` };
      }
    } else if (field === "email") {
      if (normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) {
        return { error: "email must be a valid email address." };
      }
      result.email = normalized.toLowerCase();
      continue;
    } else if (field === "service" && !SERVICES.includes(normalized)) {
      return { error: "service is not a supported option." };
    } else if (field === "message" && normalized.length > 2000) {
      return { error: "message must be 2000 characters or fewer." };
    } else if (field === "status" && !REQUEST_STATUSES.includes(normalized)) {
      return { error: "status is not a supported option." };
    }
    result[field] = normalized;
  }

  if (partial && Object.keys(result).length === 0) {
    return { error: "Provide at least one supported field to update." };
  }
  return { value: result };
}

export function validateAppointment(input, { partial = false, officeHours = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Request body must be an object." };
  }

  const unsupportedField = Object.keys(input).find((field) => !APPOINTMENT_FIELDS.includes(field));
  if (unsupportedField) {
    return { error: `${unsupportedField} is not a supported field.` };
  }

  const result = {};
  for (const field of APPOINTMENT_FIELDS) {
    if (!Object.hasOwn(input, field)) {
      if (!partial && field === "scheduledAt") {
        return { error: "scheduledAt is required." };
      }
      continue;
    }

    const value = input[field];
    if (field === "scheduledAt") {
      if (typeof value !== "string" || !value.trim() || !Number.isFinite(Date.parse(value))) {
        return { error: "scheduledAt must be a valid date and time." };
      }
      if (officeHours) {
        const officeValidation = validateOfficeHours(value, input.durationMinutes ?? 60);
        if (officeValidation.error) return officeValidation;
        result.scheduledAt = officeValidation.value;
      } else {
        result.scheduledAt = new Date(value);
      }
    } else if (field === "durationMinutes") {
      if (!Number.isInteger(value) || value < 15 || value > 480) {
        return { error: "durationMinutes must be an integer between 15 and 480." };
      }
      result.durationMinutes = value;
    } else if (field === "status") {
      if (typeof value !== "string" || !APPOINTMENT_STATUSES.includes(value.trim())) {
        return { error: "status is not a supported appointment status." };
      }
      result.status = value.trim();
    } else {
      if (typeof value !== "string") {
        return { error: `${field} must be a string.` };
      }
      const normalized = value.trim();
      const maxLength = field === "location" ? 200 : 2048;
      if (normalized.length > maxLength) {
        return { error: `${field} must be ${maxLength} characters or fewer.` };
      }
      if (field === "meetingLink" && normalized && !isHttpUrl(normalized)) {
        return { error: "meetingLink must be an HTTP or HTTPS URL." };
      }
      result[field] = normalized;
    }
  }

  if (partial && Object.keys(result).length === 0) {
    return { error: "Provide at least one supported field to update." };
  }
  return { value: result };
}

export function validateFollowUpNote(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Request body must be an object." };
  }
  const unsupportedField = Object.keys(input).find((field) => field !== "body");
  if (unsupportedField) {
    return { error: `${unsupportedField} is not a supported field.` };
  }
  if (typeof input.body !== "string" || !input.body.trim() || input.body.trim().length > 4000) {
    return { error: "body must be between 1 and 4000 characters." };
  }
  return { value: { body: input.body.trim() } };
}
