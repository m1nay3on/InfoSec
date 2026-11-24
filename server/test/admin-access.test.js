import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

test("inbox listing and mutations require an admin token", async (context) => {
  const app = createApp({
    jwtSecret: "a-test-secret-that-is-at-least-thirty-two-characters",
    corsOrigin: "http://localhost:5173",
  });
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const responses = await Promise.all([
    fetch(`${origin}/api/requests`),
    fetch(`${origin}/api/requests/mine`),
    fetch(`${origin}/api/requests/client`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
    fetch(`${origin}/api/requests/123`, { method: "PATCH", body: "{}" }),
    fetch(`${origin}/api/requests/123`, { method: "DELETE" }),
    fetch(`${origin}/api/requests/123/appointments`),
    fetch(`${origin}/api/requests/123/appointments`, { method: "POST", body: "{}" }),
    fetch(`${origin}/api/requests/123/appointments/456`, { method: "PATCH", body: "{}" }),
    fetch(`${origin}/api/requests/123/appointments/456`, { method: "DELETE" }),
    fetch(`${origin}/api/requests/123/quotes`),
    fetch(`${origin}/api/requests/123/quotes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
    fetch(`${origin}/api/requests/123/follow-up-notes`),
    fetch(`${origin}/api/requests/123/follow-up-notes`, { method: "POST", body: "{}" }),
  ]);

  assert.deepEqual(responses.map((response) => response.status), Array(responses.length).fill(401));
});
