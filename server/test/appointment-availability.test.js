import test from "node:test";
import assert from "node:assert/strict";
import Appointment from "../src/models/Appointment.js";
import { createApp } from "../src/app.js";
import {
  getClientAppointmentSlots,
  getOfficeDateBounds,
  hasAppointmentOverlap,
} from "../src/services/appointment-availability.js";

test("accepts valid Manila calendar dates and rejects invalid dates", () => {
  const bounds = getOfficeDateBounds("2026-11-30");
  assert.equal(bounds.start.toISOString(), "2026-11-29T16:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-11-30T16:00:00.000Z");
  assert.equal(getOfficeDateBounds("2026-02-30"), null);
  assert.equal(getOfficeDateBounds("30-11-2026"), null);
});

test("returns hourly availability for Monday through Saturday and closes Sunday", () => {
  const mondaySlots = getClientAppointmentSlots("2026-11-30", [], new Date("2026-11-29T00:00:00.000Z"));
  assert.equal(mondaySlots.length, 7);
  assert.deepEqual(mondaySlots.map(({ time }) => time), [
    "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00",
  ]);
  assert.ok(mondaySlots.every(({ available }) => available));
  assert.deepEqual(getClientAppointmentSlots("2026-11-29", [], new Date("2026-11-28T00:00:00.000Z")), []);
});

test("filters booked, overlapping, and past slots", () => {
  const appointments = [
    { scheduledAt: new Date("2026-11-30T02:00:00.000Z"), durationMinutes: 60 }, // 10:00 Manila
    { scheduledAt: new Date("2026-11-30T00:30:00.000Z"), durationMinutes: 60 }, // overlaps 09:00 Manila
  ];
  const slots = getClientAppointmentSlots("2026-11-30", appointments, new Date("2026-11-30T03:30:00.000Z"));
  assert.equal(slots.find(({ time }) => time === "09:00").available, false);
  assert.equal(slots.find(({ time }) => time === "10:00").available, false);
  assert.equal(slots.find(({ time }) => time === "11:00").available, false);
  assert.equal(slots.find(({ time }) => time === "12:00").available, true);
});

test("appointment overlap uses half-open time ranges", () => {
  const appointment = { scheduledAt: new Date("2026-11-30T01:00:00.000Z"), durationMinutes: 60 };
  assert.equal(hasAppointmentOverlap(new Date("2026-11-30T01:30:00.000Z"), 60, [appointment]), true);
  assert.equal(hasAppointmentOverlap(new Date("2026-11-30T02:00:00.000Z"), 60, [appointment]), false);
});

test("scheduled appointment start times have a database uniqueness guard", () => {
  const uniqueScheduledStart = Appointment.schema.indexes().find(([keys, options]) => (
    keys.scheduledAt === 1 && options.unique && options.partialFilterExpression?.status === "Scheduled"
  ));
  assert.ok(uniqueScheduledStart);
});

test("availability endpoint returns a clear validation error for an invalid date", async (context) => {
  const app = createApp({
    jwtSecret: "a-test-secret-that-is-at-least-thirty-two-characters",
    corsOrigin: "http://localhost:5173",
  });
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once("listening", resolve));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/appointments/availability?date=2026-02-30`);
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "date must be a valid calendar date in YYYY-MM-DD format.",
  });
});

test("availability endpoint excludes a reserved one-hour slot", async (context) => {
  const app = createApp({
    jwtSecret: "a-test-secret-that-is-at-least-thirty-two-characters",
    corsOrigin: "http://localhost:5173",
  });
  const server = app.listen(0);
  const originalFind = Appointment.find;
  Appointment.find = () => ({
    select: async () => [{ scheduledAt: new Date("2099-12-01T02:00:00.000Z"), durationMinutes: 60 }],
  });
  context.after(() => {
    Appointment.find = originalFind;
    return new Promise((resolve) => server.close(resolve));
  });
  await new Promise((resolve) => server.once("listening", resolve));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/appointments/availability?date=2099-12-01`);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.timeZone, "Asia/Manila");
  assert.equal(data.slots.find(({ time }) => time === "09:00").available, true);
  assert.equal(data.slots.find(({ time }) => time === "10:00").available, false);
});
