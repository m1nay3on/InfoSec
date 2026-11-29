import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    password: { type: String, select: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("Admin", adminSchema, "admins");
