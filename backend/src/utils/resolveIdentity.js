// A request is either a logged-in user (req.user set by optionalAuth) or a
// guest identified by a client-generated id in the X Guest Id header. Either
// way this returns one shape the rest of the code can treat uniformly.
function resolveIdentity(req) {
  if (req.user) return { kind: "user", id: req.user.id };
  const guestId = req.headers["x-guest-id"];
  if (typeof guestId === "string" && guestId.length >= 8) return { kind: "guest", id: guestId };
  return null;
}

module.exports = resolveIdentity;