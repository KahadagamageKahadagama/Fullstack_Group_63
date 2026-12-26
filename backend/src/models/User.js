const mongoose = require("mongoose");
const { ROLES, BRANCH_ROLES } = require("../constants/roles");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.CUSTOMER },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", default: null },
    isActive: { type: Boolean, default: true },

    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },

    // Bumping this revokes every JWT issued before it (password change/reset)
    tokenVersion: { type: Number, default: 0 },

    lastLoginIp: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },

    // Only the SHA-256 hash of a reset token is ever stored
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.pre("validate", function (next) {
  if (BRANCH_ROLES.includes(this.role)) {
    if (!this.branchId) return next(new Error(`Role "${this.role}" must be assigned to a branch`));
  } else {
    this.branchId = null;
  }
  next();
});

module.exports = mongoose.model("User", userSchema);