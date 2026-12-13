const mongoose = require("mongoose");

// Rejects objects such as {"$ne": ""} that could be used for NoSQL injection.
function isId(value) {
  return typeof value === "string" && mongoose.isValidObjectId(value);
}

module.exports = isId;