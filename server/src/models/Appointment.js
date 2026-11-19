import mongoose from "mongoose";

export const APPOINTMENT_STATUSES = ["Scheduled", "Completed", "Cancelled", "No-show"];

const appointmentSchema = new mongoose.Schema(
  {
    consultationRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ConsultationRequest",
      required: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true },
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 15, max: 480, default: 60 },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: "Scheduled", required: true },
    location: { type: String, trim: true, maxlength: 200, default: "" },
    meetingLink: { type: String, trim: true, maxlength: 2048, default: "" },
  },
  { collection: "appointments", timestamps: true },
);

appointmentSchema.index({ consultationRequestId: 1, scheduledAt: 1 });

export default mongoose.model("Appointment", appointmentSchema, "appointments");
