import mongoose from "mongoose";

export const SERVICES = [
  "Security assessment",
  "Team awareness",
  "Incident readiness",
  "Not sure yet",
];

export const REQUEST_STATUSES = ["New", "Contacted", "Scheduled"];

const consultationRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    service: { type: String, required: true, enum: SERVICES },
    message: { type: String, trim: true, maxlength: 2000, default: "" },
    status: { type: String, required: true, enum: REQUEST_STATUSES, default: "New" },
  },
  {
    collection: "consultationrequests",
    timestamps: { createdAt: true, updatedAt: true },
    toJSON: {
      transform(_document, result) {
        result.id = result._id.toString();
        delete result._id;
        delete result.__v;
        return result;
      },
    },
  },
);

consultationRequestSchema.index({ createdAt: -1 });
consultationRequestSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model("ConsultationRequest", consultationRequestSchema, "consultationrequests");
