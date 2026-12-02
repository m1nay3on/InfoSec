import "dotenv/config";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getConfig() {
  const jwtSecret = required("JWT_SECRET");
  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long.");
  }

  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port.");
  }

  const smtpUser = process.env.SMTP_USER?.trim() || "";
  const smtpPassword = process.env.SMTP_PASSWORD || "";
  if (Boolean(smtpUser) !== Boolean(smtpPassword)) {
    throw new Error("SMTP_USER and SMTP_PASSWORD must both be configured.");
  }

  const smtpPort = Number(process.env.SMTP_PORT || 465);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }

  const smtpSecureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
  if (smtpSecureValue && !["true", "false"].includes(smtpSecureValue)) {
    throw new Error("SMTP_SECURE must be true or false.");
  }

  const fromEmail = process.env.SMTP_FROM_EMAIL?.trim() || "securestartnow@gmail.com";

  return {
    port,
    mongoUri: required("MONGODB_URI"),
    jwtSecret,
    corsOrigin: process.env.CORS_ORIGIN?.trim() || "http://localhost:5173",
    email: {
      enabled: Boolean(smtpUser && smtpPassword),
      host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
      port: smtpPort,
      secure: smtpSecureValue ? smtpSecureValue === "true" : smtpPort === 465,
      user: smtpUser,
      password: smtpPassword,
      fromName: process.env.SMTP_FROM_NAME?.trim() || "SecureStart",
      fromEmail,
      adminEmail: process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || fromEmail,
    },
  };
}
