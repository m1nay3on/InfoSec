import { randomBytes } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import ConsultationRequest from "../models/ConsultationRequest.js";
import Quote from "../models/Quote.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { validateQuoteInput } from "../quote-validation.js";

const router = Router({ mergeParams: true });
router.use(requireAdmin);

router.get("/", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const quotes = await Quote.find({ requestId: req.params.requestId }).sort({ createdAt: -1 });
    return res.json({ quotes });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (req, res, next) => {
  const validation = validateQuoteInput(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });

  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const request = await ConsultationRequest.findById(req.params.requestId);
    if (!request) return res.status(404).json({ error: "Consultation request not found." });
    if (request.status !== "Contacted") {
      return res.status(409).json({ error: "Mark the request Contacted before sending a quote." });
    }

    const now = new Date();
    const quote = await Quote.create({
      ...validation.value,
      quoteNumber: `SS-${now.getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`,
      requestId: request._id,
      userId: request.userId,
      createdBy: req.admin._id,
      client: {
        name: request.name,
        company: request.company,
        email: request.email,
        ...validation.value.client,
      },
      quoteDate: now,
      status: "Sent",
      sentAt: now,
    });
    return res.status(201).json({ quote });
  } catch (error) {
    return next(error);
  }
});

export default router;
