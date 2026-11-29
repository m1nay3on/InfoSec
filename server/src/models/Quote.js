import mongoose from "mongoose";
import { CHECKLIST_STATUSES, RATE_CARD } from "../../../shared/quote-catalog.mjs";

const lineItemSchema = new mongoose.Schema(
  {
    code: { type: String, enum: RATE_CARD.map(({ code }) => code), required: true },
    service: { type: String, required: true },
    fixes: { type: String, required: true, maxlength: 2000 },
    quantity: { type: Number, required: true, min: 1, max: 10000 },
    unit: { type: String, required: true },
    unitPriceCents: { type: Number, required: true, min: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const findingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    area: { type: String, required: true },
    label: { type: String, required: true },
    response: { type: String, enum: CHECKLIST_STATUSES, required: true },
    priority: { type: String, enum: ["Critical", "High", "Medium", "Uncertain"], required: true },
  },
  { _id: false },
);

const quoteSchema = new mongoose.Schema(
  {
    quoteNumber: { type: String, required: true, unique: true },
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: "ConsultationRequest", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true },
    client: {
      name: { type: String, required: true },
      company: { type: String, required: true },
      email: { type: String, required: true },
      employees: { type: Number, required: true, min: 1 },
      devices: { type: Number, required: true, min: 1 },
      industry: { type: String, required: true },
    },
    currency: { type: String, required: true, match: /^[A-Z]{3}$/ },
    quoteDate: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    taxRate: { type: Number, required: true, min: 0, max: 100 },
    discountRate: { type: Number, required: true, min: 0, max: 100 },
    checklist: {
      type: Map,
      of: { type: String, enum: CHECKLIST_STATUSES },
      required: true,
    },
    findings: { type: [findingSchema], required: true },
    lineItems: { type: [lineItemSchema], required: true },
    phase2Items: { type: [lineItemSchema], default: [] },
    notes: { type: String, maxlength: 4000, default: "" },
    subtotalCents: { type: Number, required: true, min: 0 },
    discountCents: { type: Number, required: true, min: 0 },
    taxCents: { type: Number, required: true, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    phase2SubtotalCents: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["Sent", "Accepted", "Declined"], default: "Sent", required: true },
    sentAt: { type: Date, required: true },
    respondedAt: { type: Date },
  },
  {
    collection: "quotes",
    timestamps: true,
    toJSON: {
      flattenMaps: true,
      transform(_document, result) {
        result.id = result._id.toString();
        delete result._id;
        delete result.__v;
        delete result.userId;
        delete result.createdBy;
        delete result.requestId;
        return result;
      },
    },
  },
);

quoteSchema.index({ requestId: 1, createdAt: -1 });
quoteSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model("Quote", quoteSchema, "quotes");
