const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { ROLES } = require("../constants/roles");
const { authenticate } = require("../middleware/auth");
const { checkStrength, isCompromised } = require("../utils/passwordPolicy");
const { loginLimiter, registerLimiter, forgotPasswordLimiter } = require("../middleware/rateLimiters");
const emailService = require("../services/emailService");

const router = express.Router();
const RESET_TOKEN_MINUTES = 15;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, branchId: user.branchId ? user.branchId.toString() : null, v: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role, branchId: user.branchId };
}

router.post("/register", registerLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const strengthError = checkStrength(password);
    if (!name || !email || strengthError) {
      return res.status(400).json({ message: strengthError || "Name and a valid email are required" });
    }
    if (await isCompromised(password)) {
      return res.status(400).json({ message: "This password has appeared in known data breaches. Please choose a different one." });
    }
    if (await User.findOne({ email: String(email).toLowerCase() })) {
      return res.status(409).json({ message: "Email already registered" });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role: ROLES.CUSTOMER });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch {
    res.status(500).json({ message: "Registration failed" });
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const user = await User.findOne({ email: String(email).toLowerCase() }).select("+passwordHash");
    // Same generic response whether the account doesn't exist, the
    // password is wrong, or the account is deactivated - this is what
    // prevents account enumeration via this endpoint.
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      return res.status(423).json({ message: `Too many failed attempts. Try again in ${minutesLeft} minute(s).` });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
        user.failedLoginAttempts = 0;
      }
      await user.save();
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const ip = req.ip;
    if (user.lastLoginIp && user.lastLoginIp !== ip) {
      emailService.sendNewLoginNotice({ to: user.email, ip, when: new Date() }).catch((err) => console.error("New-login notice failed:", err.message));
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginIp = ip;
    user.lastLoginAt = new Date();
    await user.save();

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch {
    res.status(500).json({ message: "Login failed" });
  }
});

router.get("/me", authenticate, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(publicUser(user));
});

// Requires the current password (reauth for a sensitive op). Bumps
// tokenVersion, revoking every other session, and issues a fresh token so
// the caller's own session continues uninterrupted.
router.patch("/password", authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const strengthError = checkStrength(newPassword);
    if (!currentPassword || strengthError) {
      return res.status(400).json({ message: strengthError || "Current password and a new password are required" });
    }
    const user = await User.findById(req.user.id).select("+passwordHash");
    const valid = user && (await bcrypt.compare(currentPassword, user.passwordHash));
    if (!valid) return res.status(401).json({ message: "Current password is incorrect" });

    if (await isCompromised(newPassword)) {
      return res.status(400).json({ message: "This password has appeared in known data breaches. Please choose a different one." });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    emailService.sendPasswordChangedNotice({ to: user.email }).catch((err) => console.error("Password-changed notice failed:", err.message));

    res.json({ message: "Password updated", token: signToken(user) });
  } catch {
    res.status(500).json({ message: "Could not update password" });
  }
});

// Always responds identically whether the email exists or not, so this
// endpoint can't be used to enumerate registered accounts.
router.post("/forgot-password", forgotPasswordLimiter, async (req, res) => {
  const { email } = req.body;
  const generic = { message: "If that email is registered, a reset link has been sent." };
  if (!email) return res.json(generic);

  const user = await User.findOne({ email: String(email).toLowerCase() });
  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    user.resetTokenExpires = new Date(Date.now() + RESET_TOKEN_MINUTES * 60000);
    await user.save();

    const resetUrl = `${process.env.CUSTOMER_APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
    emailService.sendPasswordResetEmail({ to: user.email, resetUrl }).catch((err) => console.error("Reset email failed:", err.message));
  }
  res.json(generic);
});

// Reset tokens are single-use (cleared on success) and expire after 15
// minutes. A successful reset bumps tokenVersion, revoking any session
// active before the reset.
router.post("/reset-password", forgotPasswordLimiter, async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    const strengthError = checkStrength(newPassword);
    if (!token || strengthError) {
      return res.status(400).json({ message: strengthError || "A token and a new password are required" });
    }
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({ resetTokenHash: tokenHash, resetTokenExpires: { $gt: new Date() } }).select("+resetTokenHash");
    if (!user) return res.status(400).json({ message: "This reset link is invalid or has expired" });

    if (await isCompromised(newPassword)) {
      return res.status(400).json({ message: "This password has appeared in known data breaches. Please choose a different one." });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    emailService.sendPasswordChangedNotice({ to: user.email }).catch((err) => console.error("Password-changed notice failed:", err.message));

    res.json({ message: "Password has been reset. Please log in." });
  } catch {
    res.status(500).json({ message: "Could not reset password" });
  }
});

module.exports = router;