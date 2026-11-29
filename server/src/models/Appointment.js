import mongoose from "mongoose";

export const APPOINTMENT_STATUSES = ["Scheduled", "Completed", "Cancelled", "No-show"];

const appointmentSchema = new mongoose.Schema(
  {
    consultationRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ConsultationRequest",
      required: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 15, max: 480, default: 60 },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: "Scheduled", required: true },
    location: { type: String, trim: true, maxlength: 200, default: "" },
    meetingLink: { type: String, trim: true, maxlength: 2048, default: "" },
  },
  { collection: "appointments", timestamps: true },
);

appointmentSchema.pre("validate", function validateCreator() {
  if (!this.createdBy && !this.bookedBy) {
    this.invalidate("createdBy", "An appointment must be created by an admin or booked by a client.");
  }
  if (this.createdBy && this.bookedBy) {
    this.invalidate("bookedBy", "An appointment cannot have both an admin creator and client booker.");
  }
});

appointmentSchema.index({ consultationRequestId: 1, scheduledAt: 1 });
appointmentSchema.index({ scheduledAt: 1, status: 1 });
appointmentSchema.index(
  { scheduledAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "Scheduled" },
    name: "unique_scheduled_appointment_start",
  },
);

export default mongoose.model("Appointment", appointmentSchema, "appointments");
