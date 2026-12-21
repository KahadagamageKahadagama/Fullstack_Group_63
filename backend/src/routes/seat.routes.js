const express = require("express");
const Screening = require("../models/Screening");
const Auditorium = require("../models/Auditorium");
const SeatHold = require("../models/SeatHold");
const Booking = require("../models/Booking");
const { optionalAuth } = require("../middleware/auth");
const isId = require("../utils/isId");
const expandSeats = require("../utils/expandSeats");
const resolveIdentity = require("../utils/resolveIdentity");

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

router.get("/:id/seats", optionalAuth, async (req, res) => {
  const loaded = await loadScreeningAndSeats(req, res);
  if (!loaded) return;
  const { screening, auditorium, seats } = loaded;
  const identity = resolveIdentity(req);

  const [holds, booking] = await Promise.all([
    SeatHold.find({ screeningId: screening._id, expiresAt: { $gt: new Date() } }),
    Booking.find({ screeningId: screening._id, status: "confirmed" }, "seatLabels"),
  ]);

  const holdByLabel = new Map(holds.map((h) => [h.seatLabel, h]));
  const bookedSeats = new Set(booking.flatMap((b) => b.seatLabels));

  const seatMap = seats.map((seat) => {
    if (bookedSeats.has(seat.label)) return { ...seat, status: "booked" };
    const hold = holdByLabel.get(seat.label);
    if (hold) {
      const isMine =
        identity &&
        ((identity.kind === "user" && String(hold.userId) === identity.id) ||
          (identity.kind === "guest" && hold.guestId === identity.id));
      return { ...seat, status: isMine ? "held_by_me" : "held", expiresAt: isMine ? hold.expiresAt : undefined };
    }
    return { ...seat, status: "available" };
  });

  res.json({
    screeningId: screening._id,
    auditorium: { name: auditorium.name, type: auditorium.type },
    seats: seatMap,
  });
});

router.post("/:id/seats/:label/hold", optionalAuth, async (req, res) => {
  const identity = resolveIdentity(req);
  if (!identity) return res.status(400).json({ message: "A login or guest session is required to hold a seat" });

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

  await SeatHold.deleteOne({ screeningId: screening._id, seatLabel: label, expiresAt: { $lte: new Date() } });

  try {
    const hold = await SeatHold.create({
      screeningId: screening._id,
      seatLabel: label,
      userId: identity.kind === "user" ? identity.id : undefined,
      guestId: identity.kind === "guest" ? identity.id : undefined,
      expiresAt: new Date(Date.now() + HOLD_SECONDS * 1000),
    });
    req.app.get("io")?.to(`screening:${screening._id}`).emit("seat-locked", {
      seatLabel: label,
      expiresAt: hold.expiresAt,
    });
    res.status(201).json({ seatLabel: label, expiresAt: hold.expiresAt });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "This seat was just taken by someone else" });
    }
    res.status(500).json({ message: "Could not hold seat" });
  }
});

router.delete("/:id/seats/:label/hold", optionalAuth, async (req, res) => {
  const identity = resolveIdentity(req);
  if (!identity) return res.status(400).json({ message: "A login or guest session is required" });
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid screening id" });
  const label = req.params.label.toUpperCase();

  const filter = { screeningId: req.params.id, seatLabel: label };
  filter[identity.kind === "user" ? "userId" : "guestId"] = identity.id;

  const hold = await SeatHold.findOneAndDelete(filter);
  if (!hold) return res.status(404).json({ message: "You do not hold this seat" });

  req.app.get("io")?.to(`screening:${req.params.id}`).emit("seat-unlocked", { seatLabel: label });
  res.json({ message: "Seat released" });
});

module.exports = router;