const express = require("express");
const Auditorium = require("../models/Auditorium");
const Branch = require("../models/Branch");
const Screening = require("../models/Screening");
const { ROLES } = require("../constants/roles");
const { authenticate, authorize, branchScope } = require("../middleware/auth");
const loadBranchResource = require("../middleware/loadBranchResource");
const pick = require("../utils/pick");
const isId = require("../utils/isId");
const sendWriteError = require("../utils/sendWriteError");

const router = express.Router();

const STAFF_ROLES = [ROLES.ADMIN, ROLES.BRANCH_MANAGER, ROLES.TICKETING, ROLES.INVENTORY];
const MANAGE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_MANAGER];

router.use(authenticate);

// Staff see their own branch's auditoriums; admin sees all (optionally ?branchId=)
router.get("/", authorize(...STAFF_ROLES), async (req, res) => {
  const filter = {};
  if (req.user.role === ROLES.ADMIN) {
    if (isId(req.query.branchId)) filter.branchId = req.query.branchId;
  } else {
    filter.branchId = req.user.branchId;
  }
  res.json(await Auditorium.find(filter).sort("name"));
});

router.get("/:id", authorize(...STAFF_ROLES), loadBranchResource(Auditorium, "Auditorium"), (req, res) => {
  res.json(req.resource);
});

router.post(
  "/",
  authorize(...MANAGE_ROLES),
  branchScope((req) => req.body.branchId),
  async (req, res) => {
    try {
      const { branchId } = req.body;
      if (!isId(branchId) || !(await Branch.exists({ _id: branchId, isActive: true }))) {
        return res.status(400).json({ message: "A valid, active branchId is required" });
      }
      const auditorium = await Auditorium.create({
        ...pick(req.body, ["name", "type", "rows"]),
        branchId,
      });
      res.status(201).json(auditorium);
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

router.put("/:id", authorize(...MANAGE_ROLES), loadBranchResource(Auditorium, "Auditorium"), async (req, res) => {
  try {
    // branchId is deliberately not editable. TODO (bookings): block layout
    // changes once upcoming screenings in this auditorium have bookings.
    req.resource.set(pick(req.body, ["name", "type", "rows", "isActive"]));
    await req.resource.save();
    res.json(req.resource);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.delete("/:id", authorize(...MANAGE_ROLES), loadBranchResource(Auditorium, "Auditorium"), async (req, res) => {
  try {
    if (await Screening.exists({ auditoriumId: req.resource._id })) {
      return res.status(409).json({ message: "This auditorium has screenings. Deactivate it instead (isActive: false)." });
    }
    await req.resource.deleteOne();
    res.json({ message: "Auditorium deleted" });
  } catch (err) {
    sendWriteError(res, err);
  }
});

module.exports = router;