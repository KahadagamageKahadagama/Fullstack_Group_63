const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../src/models/User");
const Branch = require("../src/models/Branch");

async function createBranch(overrides = {}) {
  return Branch.create({
    name: `Test Branch ${Date.now()}-${Math.random()}`,
    city: "Colombo",
    address: "123 Test Street",
    ...overrides,
  });
}

async function createUser({ role = "customer", branchId = null, password = "Password@123" } = {}) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.create({
    name: "Test User",
    email: `user${Date.now()}${Math.random()}@test.com`,
    passwordHash,
    role,
    branchId,
  });
}

// Signs a token the same way the real login route does, without needing
// to actually call /auth/login first - saves an HTTP round trip per test.
function tokenFor(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, branchId: user.branchId ? user.branchId.toString() : null },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

module.exports = { createBranch, createUser, tokenFor };