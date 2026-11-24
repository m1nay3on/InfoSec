import { Router } from "express";
import Quote from "../models/Quote.js";
import { requireClient } from "../middleware/client-auth.js";

const router = Router();
router.use(requireClient);

router.get("/mine", async (req, res, next) => {
  try {
    const quotes = await Quote.find({ userId: req.client._id }).sort({ createdAt: -1 });
    const now = Date.now();
    return res.json({
      quotes: quotes.map((quote) => {
        const serialized = quote.toJSON();
        serialized.requestId = quote.requestId.toString();
        if (serialized.status === "Sent" && new Date(serialized.validUntil).getTime() < now) {
          serialized.status = "Expired";
        }
        return serialized;
      }),
    });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:quoteId/response", async (req, res, next) => {
  const { decision } = req.body ?? {};
  if (!["Accepted", "Declined"].includes(decision)) {
    return res.status(400).json({ error: "decision must be Accepted or Declined." });
  }

  try {
    const quote = await Quote.findOne({ _id: req.params.quoteId, userId: req.client._id });
    if (!quote) return res.status(404).json({ error: "Quote not found." });
    if (quote.status !== "Sent" || quote.validUntil.getTime() < Date.now()) {
      return res.status(409).json({ error: "This quote is no longer available for a response." });
    }

    quote.status = decision;
    quote.respondedAt = new Date();
    await quote.save();
    return res.json({ quote });
  } catch (error) {
    return next(error);
  }
});

export default router;
