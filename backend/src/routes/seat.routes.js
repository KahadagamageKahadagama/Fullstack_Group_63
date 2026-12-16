const express = require("express");
const Screening = require("../models/Screening");
const Auditorium = require("../models/Auditorium");
const SeatHold = require("../models/SeatHold");
const Booking = require("../models/Booking");
const { authenticate } = require("../middleware/auth");
const isId = require("../utils/isId");
const expandSeats = require("../utils/expandSeats");

const router = express.Router();
const HOLD_SECONDS = 90;

async function loadScreeningAndSeats(req, res) {
  if (!isId(req.params.id)) {
    res.status(400).json({ message: "Invalid screening id" });
    return null;
  }
  const screening = await Screening.findById(req.params.id);
  if (!screening) {
    res.status(404).json({ message: "Screening not found" });
    return null;
  }
  const auditorium = await Auditorium.findById(screening.auditoriumId);
  const seats = expandSeats(auditorium.rows);
  return { screening, auditorium, seats };
}

// Public: the seat map. Optional auth so we can flag "held by me" and its
// expiry, which lets the frontend restore a live countdown after a refresh.
router.get("/:id/seats", async (req, res) => {
  const loaded = await loadScreeningAndSeats(req, res);
  if (!loaded) return;
  const { screening, auditorium, seats } = loaded;

  let myUserId = null;
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    try {
      myUserId = require("jsonwebtoken").verify(header.slice(7), process.env.JWT_SECRET).sub;
    } catch { /* not logged in or expired - seat map still works, just with no "heldByMe" */ }
  }

  const [holds, booking] = await Promise.all([
    SeatHold.find({ screeningId: screening._id, expiresAt: { $gt: new Date() } }),
    Booking.find({ screeningId: screening._id, status: "confirmed" }, "seatLabels"),
  ]);

  const heldBy = new Map(holds.map((h) => [h.seatLabel, h.userId.toString()]));
  const holdExpiry = new Map(holds.map((h) => [h.seatLabel, h.expiresAt]));
  const bookedSeats = new Set(booking.flatMap((b) => b.seatLabels));

  const seatMap = seats.map((seat) => {
    if (bookedSeats.has(seat.label)) return { ...seat, status: "booked" };
    if (heldBy.has(seat.label)) {
      const isMine = myUserId && heldBy.get(seat.label) === myUserId;
      return {
        ...seat,
        status: isMine ? "held_by_me" : "held",
        expiresAt: isMine ? holdExpiry.get(seat.label) : undefined,
      };
    }
    return { ...seat, status: "available" };
  });

  res.json({
    screeningId: screening._id,
    auditorium: { name: auditorium.name, type: auditorium.type },
    seats: seatMap,
  });
});

// Hold a seat. Any logged-in user 
router.post("/:id/seats/:label/hold", authenticate, async (req, res) => {
  const loaded = await loadScreeningAndSeats(req, res);
  if (!loaded) return;
  const { screening, seats } = loaded;

  if (screening.status === "cancelled" || screening.startTime <= new Date()) {
    return res.status(409).json({ message: "This screening is no longer available for booking" });
  }
  const label = req.params.label.toUpperCase();
  if (!seats.some((s) => s.label === label)) {
    return res.status(400).json({ message: "That seat does not exist in this auditorium" });
  }
  if (await Booking.exists({ screeningId: screening._id, status: "confirmed", seatLabels: label })) {
    return res.status(409).json({ message: "This seat is already booked" });
  }

  // An expired hold stays in the database until MongoDB's TTL sweep (up to
  // ~60s late). Clear it first so the seat can be held again right away.
  await SeatHold.deleteOne({ screeningId: screening._id, seatLabel: label, expiresAt: { $lte: new Date() } });

  try {
    const hold = await SeatHold.create({
      screeningId: screening._id,
      seatLabel: label,
      userId: req.user.id,
      expiresAt: new Date(Date.now() + HOLD_SECONDS * 1000),
    });
    req.app.get("io")?.to(`screening:${screening._id}`).emit("seat-locked", {
      seatLabel: label,
      expiresAt: hold.expiresAt,
    });
    res.status(201).json({ seatLabel: label, expiresAt: hold.expiresAt });
  } catch (err) {
    // The unique index on (screeningId, seatLabel) is what actually prevents
    // two people holding the same seat - this catch is just reporting that.
    if (err.code === 11000) {
      return res.status(409).json({ message: "This seat was just taken by someone else" });
    }
    res.status(500).json({ message: "Could not hold seat" });
  }
});

// Release a seat you're holding (changed their mind, picked a different
// seat, or the frontend's own countdown reached zero)
router.delete("/:id/seats/:label/hold", authenticate, async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid screening id" });
  const label = req.params.label.toUpperCase();

  const hold = await SeatHold.findOneAndDelete({
    screeningId: req.params.id,
    seatLabel: label,
    userId: req.user.id, // you can only release your own hold
  });
  if (!hold) return res.status(404).json({ message: "You do not hold this seat" });

  req.app.get("io")?.to(`screening:${req.params.id}`).emit("seat-unlocked", { seatLabel: label });
  res.json({ message: "Seat released" });
});

module.exports = router;