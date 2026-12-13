const ROLES = {
  CUSTOMER: "customer",
  TICKETING: "ticketing",
  INVENTORY: "inventory",
  BRANCH_MANAGER: "branch_manager",
  ADMIN: "admin",
};

// Roles that belong to exactly one branch
const BRANCH_ROLES = [ROLES.TICKETING, ROLES.INVENTORY, ROLES.BRANCH_MANAGER];

module.exports = { ROLES, BRANCH_ROLES };