const crypto = require("crypto");

function sign(bookingId) {
  return crypto.createHmac("sha256", process.env.JWT_SECRET).update(bookingId).digest("hex");
}

function verify(bookingId, token) {
  const expected = sign(bookingId);
  const a = Buffer.from(String(token || ""), "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b); // constant-time compare, avoids timing attacks
}

module.exports = { sign, verify };