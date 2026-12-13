const jwt = require("jsonwebtoken");
const { ROLES } = require("../constants/roles");

// 1. Is the user logged in? Fills req.user from the JWT.
function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Authentication required" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.sub, role: payload.role, branchId: payload.branchId };
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

// 2. Does the user have one of the allowed roles?
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do this" });
    }
    next();
  };
}

// 3. Branch isolation. Admins pass; branch staff only pass for their own branch.
// getBranchId tells the middleware where to find the branch id in this request.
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

module.exports = { authenticate, authorize, branchScope };