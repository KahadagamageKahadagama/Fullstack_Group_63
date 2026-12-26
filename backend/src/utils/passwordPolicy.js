const MIN_LENGTH = 8;

function checkStrength(password) {
  if (typeof password !== "string" || password.length < MIN_LENGTH) {
    return "Password must be at least 8 characters";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number";
  }
  return null;
}

// Checks the "Have I Been Pwned" range API using k-anonymity: only the
// first 5 hex chars of the SHA-1 hash are sent, never the password or its
// full hash. Fails open (returns false) if the API is unreachable, so a
// network hiccup never blocks registration/reset.
async function isCompromised(password) {
  try {
    const crypto = require("crypto");
    const hash = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
    if (!res.ok) return false;
    const text = await res.text();
    return text.split("\n").some((line) => line.split(":")[0] === suffix);
  } catch {
    return false;
  }
}

module.exports = { checkStrength, isCompromised };