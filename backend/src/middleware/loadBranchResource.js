const isId = require("../utils/isId");
const { ROLES } = require("../constants/roles");

// Loads the document and checks this user is allowed to touch its branch.
function loadBranchResource(Model, label) {
  return async (req, res, next) => {
    try {
      if (!isId(req.params.id)) {
        return res.status(400).json({ message: `Invalid ${label} id` });
      }
      const doc = await Model.findById(req.params.id);
      if (!doc) return res.status(404).json({ message: `${label} not found` });
      if (req.user.role !== ROLES.ADMIN && String(doc.branchId) !== req.user.branchId) {
        return res.status(403).json({ message: "You can only access your own branch" });
      }
      req.resource = doc;
      next();
    } catch (err) {
      res.status(500).json({ message: `Could not load ${label}` });
    }
  };
}

module.exports = loadBranchResource;