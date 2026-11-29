import Admin from "./models/Admin.js";
import Appointment from "./models/Appointment.js";
import ConsultationRequest from "./models/ConsultationRequest.js";
import FollowUpNote from "./models/FollowUpNote.js";
import Quote from "./models/Quote.js";
import User from "./models/User.js";
import { findOrCreateUser } from "./services/users.js";

export async function initializeDatabase() {
  await Promise.all([
    Admin.init(),
    User.init(),
    ConsultationRequest.init(),
    Appointment.init(),
    FollowUpNote.init(),
    Quote.init(),
  ]);
  await linkRequestsToUsers();
}

async function linkRequestsToUsers() {
  const unlinkedRequests = ConsultationRequest.find({
    $or: [{ userId: { $exists: false } }, { userId: null }],
  }).cursor();

  for await (const request of unlinkedRequests) {
    const user = await findOrCreateUser(request);
    await ConsultationRequest.updateOne(
      { _id: request._id, $or: [{ userId: { $exists: false } }, { userId: null }] },
      { $set: { userId: user._id } },
      { runValidators: true, timestamps: false },
    );
  }
}
