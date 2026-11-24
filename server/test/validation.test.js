import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAppointment,
  validateFollowUpNote,
  validateRequest,
} from "../src/validation.js";

const validRequest = {
  name: "Jamie Taylor",
  company: "Example Co",
  email: "JAMIE@example.com",
  service: "Security assessment",
  message: "",
};

test("validates and normalizes public consultation requests", () => {
  assert.deepEqual(validateRequest(validRequest), {
    value: { ...validRequest, email: "jamie@example.com" },
  });
});

test("rejects unsupported fields and invalid values", () => {
  assert.match(validateRequest({ ...validRequest, status: "Scheduled" }).error, /status/);
  assert.match(validateRequest({ ...validRequest, service: "Unknown" }).error, /service/);
  assert.match(validateRequest({ ...validRequest, email: "not-an-email" }).error, /email/);
});

test("allows only supported non-empty partial updates", () => {
  assert.deepEqual(validateRequest({ status: "Contacted" }, { partial: true }), {
    value: { status: "Contacted" },
  });
  assert.match(validateRequest({ status: "Owner" }, { partial: true }).error, /status/);
  assert.match(validateRequest({ createdAt: "later" }, { partial: true }).error, /supported field/);
});

test("validates appointment scheduling fields and partial updates", () => {
  const input = {
    scheduledAt: "2099-12-01T01:00:00.000Z",
    durationMinutes: 45,
    meetingLink: "https://meet.example.com/room",
  };
  const result = validateAppointment(input);
  assert.equal(result.value.scheduledAt.toISOString(), input.scheduledAt);
  assert.equal(result.value.durationMinutes, 45);
  assert.equal(result.value.meetingLink, input.meetingLink);
  assert.deepEqual(validateAppointment({ status: "Completed" }, { partial: true }), {
    value: { status: "Completed" },
  });
  assert.match(validateAppointment({ ...input, durationMinutes: 10 }).error, /durationMinutes/);
  assert.match(validateAppointment({ ...input, meetingLink: "javascript:alert(1)" }).error, /meetingLink/);
});

test("validates client appointment times in Asia/Manila office hours", () => {
  const atThreePm = "2099-12-01T07:00:00.000Z";
  assert.equal(validateAppointment({ scheduledAt: atThreePm }, { officeHours: true }).value.scheduledAt.toISOString(), atThreePm);
  assert.match(validateAppointment({ scheduledAt: "2099-12-06T01:00:00.000Z" }, { officeHours: true }).error, /Monday through Saturday/);
  assert.match(validateAppointment({ scheduledAt: "2099-12-01T08:00:00.000Z" }, { officeHours: true }).error, /9:00 AM to 3:00 PM/);
  assert.match(validateAppointment({ scheduledAt: "2099-12-01T07:00:00.000Z", durationMinutes: 90 }, { officeHours: true }).error, /9:00 AM to 3:00 PM/);
  assert.match(validateAppointment({ scheduledAt: "2000-12-01T01:00:00.000Z" }, { officeHours: true }).error, /future/);
});

test("validates follow-up note content and rejects extra fields", () => {
  assert.deepEqual(validateFollowUpNote({ body: " Called to confirm timing. " }), {
    value: { body: "Called to confirm timing." },
  });
  assert.match(validateFollowUpNote({ body: " " }).error, /body/);
  assert.match(validateFollowUpNote({ body: "Note", createdBy: "admin" }).error, /supported field/);
});
