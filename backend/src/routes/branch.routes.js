const express = require("express");
const Branch = require("../models/Branch");
const { ROLES } = require("../constants/roles");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

// Public: customers need to see the branches
router.get("/", async (req, res) => {
  const branches = await Branch.find({ isActive: true }).sort("name");
  res.json(branches);
});

router.get("/:id", async (req, res) => {
  const branch = await Branch.findById(req.params.id);
  if (!branch) return res.status(404).json({ message: "Branch not found" });
  res.json(branch);
});

// Admin only from here down
router.post("/", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const { name, city, address, phone } = req.body;
    const branch = await Branch.create({ name, city, address, phone });
    res.status(201).json(branch);
  } catch (err) {
    res.status(400).json({ message: err.message });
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
    res.status(400).json({ message: err.message });
  }
});

router.delete("/:id", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  const branch = await Branch.findByIdAndDelete(req.params.id);
  if (!branch) return res.status(404).json({ message: "Branch not found" });
  res.json({ message: "Branch deleted" });
});

module.exports = router;