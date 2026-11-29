import mongoose from "mongoose";

const followUpNoteSchema = new mongoose.Schema(
  {
    consultationRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ConsultationRequest",
      required: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
  },
  { collection: "followupnotes", timestamps: { createdAt: true, updatedAt: false } },
);

followUpNoteSchema.index({ consultationRequestId: 1, createdAt: -1 });

export default mongoose.model("FollowUpNote", followUpNoteSchema, "followupnotes");
