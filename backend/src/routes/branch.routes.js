const express = require("express");
const Branch = require("../models/Branch");
const { ROLES } = require("../constants/roles");
const { authenticate, authorize, branchScope } = require("../middleware/auth");
const sendWriteError = require("../utils/sendWriteError");

const router = express.Router();

router.get("/", async (req, res) => {
  const branches = await Branch.find({ isActive: true }).sort("name");
  res.json(branches);
});

router.get("/:id", async (req, res) => {
  const branch = await Branch.findById(req.params.id);
  if (!branch) return res.status(404).json({ message: "Branch not found" });
  res.json(branch);
});

router.post("/", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const { name, city, address, phone } = req.body;
    const branch = await Branch.create({ name, city, address, phone });
    res.status(201).json(branch);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.put("/:id", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const { name, city, address, phone, isActive } = req.body;
    const branch = await Branch.findByIdAndUpdate(
      req.params.id,
      { name, city, address, phone, isActive },
      { new: true, runValidators: true }
    );
    if (!branch) return res.status(404).json({ message: "Branch not found" });
    res.json(branch);
  } catch (err) {
    sendWriteError(res, err);
  }
});

// Self-service edit for a branch manager: only the contact-detail fields,
router.patch(
  "/:id",
  authenticate,
  authorize(ROLES.BRANCH_MANAGER, ROLES.ADMIN),
  branchScope((req) => req.params.id),
  async (req, res) => {
    try {
      const { address, phone } = req.body;
      const update = {};
      if (typeof address === "string" && address.trim()) update.address = address.trim();
      if (typeof phone === "string") update.phone = phone.trim();
      if (Object.keys(update).length === 0) {
        return res.status(400).json({ message: "Provide an address and/or phone to update" });
      }
      const branch = await Branch.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
      if (!branch) return res.status(404).json({ message: "Branch not found" });
      res.json(branch);
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

router.delete("/:id", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  const branch = await Branch.findByIdAndDelete(req.params.id);
  if (!branch) return res.status(404).json({ message: "Branch not found" });
  res.json({ message: "Branch deleted" });
});

module.exports = router;