import nodemailer from "nodemailer";

const OFFICE_TIME_ZONE = "Asia/Manila";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatBookingDate(value) {
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: OFFICE_TIME_ZONE,
  }).format(new Date(value));
}

function formatBookingTime(value) {
  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: OFFICE_TIME_ZONE,
  }).format(new Date(value));
}

function formatDetails(rows) {
  return rows.map(([label, value]) => `
    <tr>
      <td style="padding:12px 0;color:#718078;font-size:14px;border-bottom:1px solid #e8ede8;">${escapeHtml(label)}</td>
      <td style="padding:12px 0;color:#17241f;font-size:14px;font-weight:600;text-align:right;border-bottom:1px solid #e8ede8;">${escapeHtml(value)}</td>
    </tr>`).join("");
}

export function createBookingEmailContent(audience, request, appointment) {
  const isAdmin = audience === "admin";
  const date = formatBookingDate(appointment.scheduledAt);
  const time = formatBookingTime(appointment.scheduledAt);
  const reference = String(request.id || request._id || "").slice(-8).toUpperCase();
  const heading = isAdmin ? "A new consultation is booked" : "Your consultation is confirmed";
  const greeting = isAdmin
    ? "A client has booked a consultation with SecureStart."
    : `Hi ${escapeHtml(request.name)}, your consultation is booked. We look forward to speaking with you.`;
  const details = [
    ...(isAdmin ? [["Client", request.name], ["Client email", request.email], ["Company", request.company]] : []),
    ["Service", request.service],
    ["Date", date],
    ["Time", `${time} (Asia/Manila)`],
    ["Duration", `${appointment.durationMinutes || 60} minutes`],
    ...(appointment.location ? [["Location", appointment.location]] : []),
    ...(isAdmin && request.message ? [["Notes", request.message]] : []),
  ];
  const subject = isAdmin
    ? `New consultation booking: ${String(request.name).replace(/[\r\n]/g, " ")}`
    : "Your SecureStart consultation is confirmed";
  const textDetails = details.map(([label, value]) => `${label}: ${value}`).join("\n");
  const text = `${heading}\n\n${isAdmin ? "A client has booked a consultation with SecureStart." : `Hi ${request.name}, your consultation is booked.`}\n\n${textDetails}\n\nBooking reference: ${reference}\nFor changes, reply to this email or contact securestartnow@gmail.com.\n\nSecureStart`;
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background:#f3f7f3;font-family:Arial,Helvetica,sans-serif;color:#17241f;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(heading)} - ${escapeHtml(date)} at ${escapeHtml(time)} Manila time.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;background:#ffffff;border:1px solid #e3ebe3;border-radius:12px;overflow:hidden;">
          <tr><td style="padding:24px 32px;background:#1d503f;color:#ffffff;">
            <div style="font-size:20px;font-weight:700;letter-spacing:-.3px;">SecureStart</div>
            <div style="margin-top:5px;color:#d7e7db;font-size:12px;">Consultation booking</div>
          </td></tr>
          <tr><td style="padding:32px;">
            <div style="display:inline-block;padding:6px 10px;border-radius:20px;background:#edf4ec;color:#2e745b;font-size:12px;font-weight:700;">${isAdmin ? "NEW BOOKING" : "BOOKING CONFIRMED"}</div>
            <h1 style="margin:16px 0 10px;color:#17241f;font-size:24px;line-height:1.3;">${escapeHtml(heading)}</h1>
            <p style="margin:0 0 24px;color:#617168;font-size:15px;line-height:1.6;">${greeting}</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${formatDetails(details)}</table>
            <div style="margin-top:22px;padding:16px;border-radius:8px;background:#f3f7f3;">
              <div style="color:#718078;font-size:12px;">BOOKING REFERENCE</div>
              <div style="margin-top:5px;color:#1d503f;font-size:15px;font-weight:700;">${escapeHtml(reference)}</div>
            </div>
            <p style="margin:22px 0 0;color:#617168;font-size:13px;line-height:1.6;">Need to make a change? Reply to this email or contact <a href="mailto:securestartnow@gmail.com" style="color:#2e745b;text-decoration:none;">securestartnow@gmail.com</a>.</p>
          </td></tr>
          <tr><td style="padding:18px 32px;border-top:1px solid #e8ede8;color:#87938a;font-size:12px;line-height:1.5;">SecureStart - Practical cybersecurity for your business</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export async function sendBookingEmails(emailConfig, request, appointment) {
  if (!emailConfig?.enabled) {
    return { client: "not_configured", admin: "not_configured" };
  }

  const transporter = nodemailer.createTransport({
    host: emailConfig.host,
    port: emailConfig.port,
    secure: emailConfig.secure,
    auth: { user: emailConfig.user, pass: emailConfig.password },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  const messages = [
    {
      audience: "client",
      to: request.email,
      content: createBookingEmailContent("client", request, appointment),
    },
    {
      audience: "admin",
      to: emailConfig.adminEmail,
      content: createBookingEmailContent("admin", request, appointment),
    },
  ];
  const results = await Promise.allSettled(messages.map(({ to, content }) => transporter.sendMail({
    from: { name: emailConfig.fromName, address: emailConfig.fromEmail },
    to,
    replyTo: emailConfig.fromEmail,
    ...content,
  })));

  const delivery = {};
  results.forEach((result, index) => {
    const audience = messages[index].audience;
    if (result.status === "fulfilled") {
      delivery[audience] = "sent";
    } else {
      delivery[audience] = "failed";
      console.error(`Could not send booking email to ${audience}:`, result.reason?.message || result.reason);
    }
  });
  return delivery;
}
