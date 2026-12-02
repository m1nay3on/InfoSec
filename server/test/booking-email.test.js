import assert from "node:assert/strict";
import test from "node:test";
import { createBookingEmailContent, sendBookingEmails } from "../src/services/booking-email.js";

const request = {
  id: "0123456789abcdef01234567",
  name: "<script>alert(1)</script>",
  company: "Example & Co",
  email: "client@example.com",
  service: "Security assessment",
  message: "<img src=x onerror=alert(1)>",
};
const appointment = {
  scheduledAt: new Date("2027-01-15T01:00:00.000Z"),
  durationMinutes: 60,
};

test("booking emails render Manila appointment details and escape user content", () => {
  const clientEmail = createBookingEmailContent("client", request, appointment);
  const adminEmail = createBookingEmailContent("admin", request, appointment);

  assert.match(clientEmail.html, /Friday, January 15, 2027/);
  assert.match(clientEmail.html, /9:00 AM \(Asia\/Manila\)/);
  assert.doesNotMatch(clientEmail.html, /<script>/);
  assert.doesNotMatch(adminEmail.html, /<img src=x/);
  assert.match(adminEmail.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(adminEmail.html, /client@example\.com/);
  assert.doesNotMatch(clientEmail.html, /client@example\.com/);
  assert.equal(clientEmail.subject, "Your SecureStart consultation is confirmed");
});

test("booking email delivery reports unconfigured SMTP without affecting bookings", async () => {
  assert.deepEqual(await sendBookingEmails(undefined, request, appointment), {
    client: "not_configured",
    admin: "not_configured",
  });
});
