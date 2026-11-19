import { Router } from "express";
import mongoose from "mongoose";
import ConsultationRequest from "../models/ConsultationRequest.js";
import FollowUpNote from "../models/FollowUpNote.js";
import { requireAdmin } from "../middleware/admin-auth.js";
import { validateFollowUpNote } from "../validation.js";

const router = Router({ mergeParams: true });
router.use(requireAdmin);

async function findConsultationRequest(requestId) {
  if (!mongoose.isValidObjectId(requestId)) {
    return null;
  }
  return ConsultationRequest.findById(requestId).select("_id");
}

router.get("/", async (req, res, next) => {
  try {
    if (!(await findConsultationRequest(req.params.requestId))) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const notes = await FollowUpNote.find({ consultationRequestId: req.params.requestId })
      .sort({ createdAt: -1 });
    return res.json({ notes });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (req, res, next) => {
  const validation = validateFollowUpNote(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    if (!(await findConsultationRequest(req.params.requestId))) {
      return res.status(404).json({ error: "Consultation request not found." });
    }
    const note = await FollowUpNote.create({
      ...validation.value,
      consultationRequestId: req.params.requestId,
      createdBy: req.admin._id,
    });
    return res.status(201).json({ note });
  } catch (error) {
    return next(error);
  }
});

export default router;
