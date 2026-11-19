import test from "node:test";
import assert from "node:assert/strict";
import ConsultationRequest from "../src/models/ConsultationRequest.js";
import Appointment from "../src/models/Appointment.js";
import FollowUpNote from "../src/models/FollowUpNote.js";
import User from "../src/models/User.js";

test("consultation requests reference a user and users have unique email addresses", () => {
  const userReference = ConsultationRequest.schema.path("userId");
  assert.equal(userReference.options.ref, "User");
  assert.equal(userReference.options.required, true);
  assert.equal(User.schema.path("email").options.unique, true);
});

test("appointments and follow-up notes reference consultation requests and their creating admin", () => {
  for (const model of [Appointment, FollowUpNote]) {
    const requestReference = model.schema.path("consultationRequestId");
    const adminReference = model.schema.path("createdBy");
    assert.equal(requestReference.options.ref, "ConsultationRequest");
    assert.equal(requestReference.options.required, true);
    assert.equal(adminReference.options.ref, "Admin");
    assert.equal(adminReference.options.required, true);
  }
});
