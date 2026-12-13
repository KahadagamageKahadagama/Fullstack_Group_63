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
  },
  { timestamps: true }
);

// Staff must belong to a branch; customers and admins must not
userSchema.pre("validate", function (next) {
  if (BRANCH_ROLES.includes(this.role)) {
    if (!this.branchId) {
      return next(new Error(`Role "${this.role}" must be assigned to a branch`));
    }
  } else {
    this.branchId = null;
  }
  next();
});

module.exports = mongoose.model("User", userSchema);