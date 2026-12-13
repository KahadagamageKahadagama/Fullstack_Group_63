const express = require("express");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const Branch = require("../models/Branch");
const { ROLES, BRANCH_ROLES } = require("../constants/roles");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.BRANCH_MANAGER));

// Which roles each creator is allowed to create
const CREATABLE_ROLES = {
  [ROLES.ADMIN]: [ROLES.TICKETING, ROLES.INVENTORY, ROLES.BRANCH_MANAGER, ROLES.ADMIN],
  [ROLES.BRANCH_MANAGER]: [ROLES.TICKETING, ROLES.INVENTORY],
};

function publicUser(u) {
  return { id: u._id, name: u.name, email: u.email, role: u.role, branchId: u.branchId, isActive: u.isActive };
}

const isId = (value) => typeof value === "string" && mongoose.isValidObjectId(value);

// Create a staff account
router.post("/", async (req, res) => {
  try {
    const { name, email, password, role, branchId } = req.body;
    if (!name || !email || !password || !role || String(password).length < 8) {
      return res.status(400).json({ message: "Name, email, role and a password of 8+ characters are required" });
    }
    if (!CREATABLE_ROLES[req.user.role].includes(role)) {
      return res.status(403).json({ message: `You cannot create a "${role}" account` });
    }

    const needsBranch = BRANCH_ROLES.includes(role);
    if (needsBranch) {
      if (!isId(branchId)) return res.status(400).json({ message: "A valid branchId is required for this role" });
      if (req.user.role === ROLES.BRANCH_MANAGER && branchId !== req.user.branchId) {
        return res.status(403).json({ message: "You can only create staff for your own branch" });
      }
      if (!(await Branch.exists({ _id: branchId, isActive: true }))) {
        return res.status(400).json({ message: "Branch not found or inactive" });
      }
    }

    if (await User.findOne({ email: String(email).toLowerCase() })) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({
      name,
      email: String(email),
      passwordHash,
      role,
      branchId: needsBranch ? branchId : null,
    });
    res.status(201).json(publicUser(user));
  } catch (err) {
    if (err.name === "ValidationError") return res.status(400).json({ message: err.message });
    res.status(500).json({ message: "Could not create user" });
  }
});

router.get("/", async (req, res) => {
  const filter = {};
  if (req.user.role === ROLES.BRANCH_MANAGER) {
    filter.branchId = req.user.branchId;
    filter.role = { $in: CREATABLE_ROLES[ROLES.BRANCH_MANAGER] };
  } else {
    if (isId(req.query.branchId)) filter.branchId = req.query.branchId;
    if (typeof req.query.role === "string" && Object.values(ROLES).includes(req.query.role)) {
      filter.role = req.query.role;
    }
  }
  const users = await User.find(filter).sort("name");
  res.json(users.map(publicUser));
});

async function loadManageableUser(req, res) {
  if (!isId(req.params.id)) {
    res.status(400).json({ message: "Invalid user id" });
    return null;
  }
  const target = await User.findById(req.params.id);
  if (!target) {
    res.status(404).json({ message: "User not found" });
    return null;
  }
  if (req.user.role === ROLES.BRANCH_MANAGER) {
    const isOwnStaff =
      String(target.branchId) === req.user.branchId &&
      CREATABLE_ROLES[ROLES.BRANCH_MANAGER].includes(target.role);
    if (!isOwnStaff) {
      res.status(403).json({ message: "You can only manage staff in your own branch" });
      return null;
    }
  }
  return target;
}

router.get("/:id", async (req, res) => {
  const target = await loadManageableUser(req, res);
  if (target) res.json(publicUser(target));
});

router.patch("/:id", async (req, res) => {
  try {
    const target = await loadManageableUser(req, res);
    if (!target) return;

    const { name, isActive } = req.body;
    if (typeof isActive === "boolean") {
      if (isActive === false && String(target._id) === req.user.id) {
        return res.status(400).json({ message: "You cannot deactivate your own account" });
      }
      target.isActive = isActive;
    }
    if (typeof name === "string" && name.trim()) target.name = name.trim();

    await target.save();
    res.json(publicUser(target));
  } catch (err) {
    res.status(500).json({ message: "Could not update user" });
  }
});

module.exports = router;