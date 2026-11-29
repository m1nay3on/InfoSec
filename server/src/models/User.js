import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, select: false },
    password: { type: String, select: false },
  },
  {
    collection: "users",
    timestamps: true,
  },
);

export default mongoose.model("User", userSchema, "users");
