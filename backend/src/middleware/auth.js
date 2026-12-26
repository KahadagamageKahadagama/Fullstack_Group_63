const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { ROLES } = require("../constants/roles");

async function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Authentication required" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    console.error("JWT verification failed:", err.message);
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  try {
    const user = await User.findById(payload.sub).select("role branchId isActive tokenVersion");
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Account not found or deactivated" });
    }
    // tokenVersion lets a password change/reset revoke every token issued
    // before it, since JWTs otherwise can't be individually invalidated.
    if ((payload.v || 0) !== (user.tokenVersion || 0)) {
      return res.status(401).json({ message: "Session expired, please log in again" });
    }
    req.user = {
      id: user._id.toString(),
      role: user.role,
      branchId: user.branchId ? user.branchId.toString() : null,
    };
    next();
  } catch (err) {
    console.error("Authentication lookup failed:", err.message);
    return res.status(500).json({ message: "Authentication failed" });
  }
}

async function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select("role branchId isActive tokenVersion");
    const versionMatches = user && (payload.v || 0) === (user.tokenVersion || 0);
    req.user =
      user && user.isActive && versionMatches
        ? { id: user._id.toString(), role: user.role, branchId: user.branchId ? user.branchId.toString() : null }
        : null;
  } catch {
    req.user = null;
  }
  next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do this" });
    }
    next();
  };
}

function branchScope(getBranchId) {
  return (req, res, next) => {
    if (req.user.role === ROLES.ADMIN) return next();
    const target = getBranchId(req);
    if (!target || String(target) !== String(req.user.branchId)) {
      return res.status(403).json({ message: "You can only access your own branch" });
    }
    next();
  };
}

module.exports = { authenticate, optionalAuth, authorize, branchScope };