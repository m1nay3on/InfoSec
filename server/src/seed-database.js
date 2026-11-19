import mongoose from "mongoose";
import { getConfig } from "./config.js";
import { initializeDatabase } from "./initialize-database.js";
import Admin from "./models/Admin.js";
import Appointment from "./models/Appointment.js";
import ConsultationRequest from "./models/ConsultationRequest.js";
import FollowUpNote from "./models/FollowUpNote.js";
import User from "./models/User.js";

const sampleUser = {
  name: "Taylor Sample",
  company: "Example Studio",
  email: "mongodb-modeling-demo@example.com",
};
const sampleRequest = {
  service: "Security assessment",
  message: "Fictional sample request for MongoDB data modeling.",
  status: "Scheduled",
};
const sampleAppointments = [
  {
    scheduledAt: new Date("2026-12-03T16:00:00.000Z"),
    durationMinutes: 45,
    status: "Scheduled",
    location: "Video call",
    meetingLink: "https://meet.example.com/sample-session",
  },
  {
    scheduledAt: new Date("2026-11-18T16:00:00.000Z"),
    durationMinutes: 60,
    status: "Completed",
    location: "Example Studio",
    meetingLink: "",
  },
];
const sampleNotes = [
  "Fictional sample note: confirmed the consultation time by email.",
  "Fictional sample note: assessment scope discussed; no real client details.",
];

async function seedDatabase() {
  await initializeDatabase();

  const admin = await Admin.findOne({ active: true }).sort({ createdAt: 1 }).select("_id");
  if (!admin) {
    throw new Error("Create an active admin first with `npm run create-admin -- admin@example.com`.");
  }

  const user = await User.findOneAndUpdate(
    { email: sampleUser.email },
    { $setOnInsert: sampleUser },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  let request = await ConsultationRequest.findOne({
    userId: user._id,
    email: sampleUser.email,
    message: sampleRequest.message,
  });
  if (!request) {
    request = await ConsultationRequest.create({
      ...sampleUser,
      ...sampleRequest,
      userId: user._id,
    });
  }

  for (const appointment of sampleAppointments) {
    await Appointment.updateOne(
      { consultationRequestId: request._id, scheduledAt: appointment.scheduledAt },
      {
        $setOnInsert: {
          ...appointment,
          consultationRequestId: request._id,
          createdBy: admin._id,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  for (const body of sampleNotes) {
    await FollowUpNote.updateOne(
      { consultationRequestId: request._id, body },
      { $setOnInsert: { consultationRequestId: request._id, createdBy: admin._id, body } },
      { upsert: true, runValidators: true },
    );
  }

  console.log("Sample data is ready: 1 user, 1 consultation request, 2 appointments, 2 follow-up notes.");
}

try {
  const config = getConfig();
  await mongoose.connect(config.mongoUri);
  await seedDatabase();
} catch (error) {
  console.error("Could not seed MongoDB sample data:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
