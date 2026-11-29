import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";

test("client auth validates input and rejects tokens without the client role", async (context) => {
  const config = {
    jwtSecret: "a-test-secret-that-is-at-least-thirty-two-characters",
    corsOrigin: "http://localhost:5173",
  };
  const app = createApp(config);
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const invalidRegistration = await fetch(`${origin}/api/auth/client/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Jamie Taylor",
      company: "Example Studio",
      email: "jamie@example.com",
      password: "short",
    }),
  });
  assert.equal(invalidRegistration.status, 400);

  const missingUnifiedLogin = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "jamie@example.com" }),
  });
  assert.equal(missingUnifiedLogin.status, 400);

  const missingLogin = await fetch(`${origin}/api/auth/client/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "jamie@example.com" }),
  });
  assert.equal(missingLogin.status, 400);

  const missingSession = await fetch(`${origin}/api/auth/client/me`);
  assert.equal(missingSession.status, 401);

  const adminToken = jwt.sign(
    { role: "admin" },
    config.jwtSecret,
    { subject: "admin-id", expiresIn: "8h" },
  );
  const wrongRole = await fetch(`${origin}/api/auth/client/me`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(wrongRole.status, 403);

  const adminCannotReadClientRequests = await fetch(`${origin}/api/requests/mine`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminCannotReadClientRequests.status, 403);

  const adminCannotCreateClientBooking = await fetch(`${origin}/api/requests/client`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(adminCannotCreateClientBooking.status, 403);

  const adminCannotReadClientQuotes = await fetch(`${origin}/api/quotes/mine`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminCannotReadClientQuotes.status, 403);

  const clientToken = jwt.sign(
    { role: "client" },
    config.jwtSecret,
    { subject: "client-id", expiresIn: "8h" },
  );
  const restrictedInbox = await fetch(`${origin}/api/requests`, {
    headers: { Authorization: `Bearer ${clientToken}` },
  });
  assert.equal(restrictedInbox.status, 403);
});
