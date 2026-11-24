import test from "node:test";
import assert from "node:assert/strict";
import ConsultationRequest from "../src/models/ConsultationRequest.js";
import Appointment from "../src/models/Appointment.js";
import FollowUpNote from "../src/models/FollowUpNote.js";
import User from "../src/models/User.js";
import Quote from "../src/models/Quote.js";

test("consultation requests reference a user and users have unique email addresses", () => {
  const userReference = ConsultationRequest.schema.path("userId");
  assert.equal(userReference.options.ref, "User");
  assert.equal(userReference.options.required, true);
  assert.equal(User.schema.path("email").options.unique, true);
  assert.equal(User.schema.path("passwordHash").options.select, false);
});

test("appointments may be created by an admin or booked by a client", async () => {
  const requestReference = Appointment.schema.path("consultationRequestId");
  assert.equal(requestReference.options.ref, "ConsultationRequest");
  assert.equal(requestReference.options.required, true);
  assert.equal(Appointment.schema.path("createdBy").options.ref, "Admin");
  assert.equal(Appointment.schema.path("bookedBy").options.ref, "User");

  const requestId = new Appointment()._id;
  const clientId = new Appointment()._id;
  const clientBooking = new Appointment({
    consultationRequestId: requestId,
    bookedBy: clientId,
    scheduledAt: new Date("2099-12-01T01:00:00.000Z"),
  });
  await assert.doesNotReject(clientBooking.validate());
  const unownedAppointment = new Appointment({
    consultationRequestId: requestId,
    scheduledAt: new Date("2099-12-01T01:00:00.000Z"),
  });
  await assert.rejects(unownedAppointment.validate(), /createdBy/);
});

test("follow-up notes remain linked to their creating admin", () => {
  const requestReference = FollowUpNote.schema.path("consultationRequestId");
  const adminReference = FollowUpNote.schema.path("createdBy");
  assert.equal(requestReference.options.ref, "ConsultationRequest");
  assert.equal(requestReference.options.required, true);
  assert.equal(adminReference.options.ref, "Admin");
  assert.equal(adminReference.options.required, true);
});

test("quotes reference their request, client, and creating admin", () => {
  assert.equal(Quote.schema.path("requestId").options.ref, "ConsultationRequest");
  assert.equal(Quote.schema.path("userId").options.ref, "User");
  assert.equal(Quote.schema.path("createdBy").options.ref, "Admin");
});
