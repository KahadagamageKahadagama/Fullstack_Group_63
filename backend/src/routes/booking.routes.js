const express = require("express");
const QRCode = require("qrcode");
const Screening = require("../models/Screening");
const Auditorium = require("../models/Auditorium");
const SeatHold = require("../models/SeatHold");
const Booking = require("../models/Booking");
const User = require("../models/User");
const expandSeats = require("../utils/expandSeats");
const isId = require("../utils/isId");
const sendWriteError = require("../utils/sendWriteError");
const { authenticate, authorize } = require("../middleware/auth");
const { ROLES } = require("../constants/roles");
const paymentService = require("../services/paymentService");
const ticketToken = require("../utils/ticketToken");
const emailService = require("../services/emailService");

const router = express.Router();

function releaseHolds(screeningId, seatLabels) {
  return SeatHold.deleteMany({ screeningId, seatLabel: { $in: seatLabels } });
}

// Create a booking: charge for the seats the current user currently holds.
// A Booking document is only ever created after payment succeeds - a
// declined payment creates nothing and frees the seats immediately.
router.post("/", authenticate, async (req, res) => {
  try {
    const { screeningId, seatLabels, cardNumber } = req.body;
    if (!isId(screeningId) || !Array.isArray(seatLabels) || seatLabels.length === 0) {
      return res.status(400).json({ message: "screeningId and a non-empty seatLabels array are required" });
    }
    const labels = [...new Set(seatLabels.map((l) => String(l).toUpperCase()))];

    const screening = await Screening.findById(screeningId);
    if (!screening || screening.status === "cancelled") {
      return res.status(404).json({ message: "Screening not found" });
    }
    if (screening.startTime <= new Date()) {
      return res.status(409).json({ message: "This screening has already started" });
    }

    const auditorium = await Auditorium.findById(screening.auditoriumId);
    const seatInfo = new Map(expandSeats(auditorium.rows).map((s) => [s.label, s.seatClass]));
    for (const label of labels) {
      if (!seatInfo.has(label)) return res.status(400).json({ message: `Seat ${label} does not exist` });
    }

    // Every seat must currently be held by THIS user and not expired.
    // This re-uses the seat-hold's uniqueness guarantee as the booking's
    // anti-double-booking mechanism, rather than needing a second lock here.
    const holds = await SeatHold.find({
      screeningId,
      seatLabel: { $in: labels },
      userId: req.user.id,
      expiresAt: { $gt: new Date() },
    });
    if (holds.length !== labels.length) {
      return res.status(409).json({ message: "One or more seats are no longer held by you. Please reselect your seats." });
    }

    const totalAmount = labels.reduce((sum, label) => {
      const seatClass = seatInfo.get(label);
      return sum + (seatClass === "premium" ? screening.prices.premium : screening.prices.standard);
    }, 0);

    const payment = await paymentService.charge({ amount: totalAmount, cardNumber });
    if (!payment.success) {
      // A declined payment frees the seats, so other customers aren't
      // blocked by someone's failed card for the rest of the hold window.
      await releaseHolds(screeningId, labels);
      req.app.get("io")?.to(`screening:${screeningId}`).emit("seats-released", { seatLabels: labels });
      return res.status(402).json({ message: payment.message || "Payment was declined" });
    }

    const booking = await Booking.create({
      screeningId,
      userId: req.user.id,
      seatLabels: labels,
      totalAmount,
      paymentReference: payment.reference,
    });
    await releaseHolds(screeningId, labels);
    req.app.get("io")?.to(`screening:${screeningId}`).emit("seats-booked", { seatLabels: labels });

    // Fire-and-forget: a failed email should never fail the booking itself.
    User.findById(req.user.id)
      .then(async (user) => {
        if (!user) return;
        const token = ticketToken.sign(booking._id.toString());
        const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ bookingId: booking._id.toString(), token }));
        return emailService.sendBookingConfirmation({
          to: user.email,
          seatLabels: labels,
          totalAmount,
          paymentReference: payment.reference,
          qrDataUrl,
        });
      })
      .catch((err) => console.error("Failed to send booking email:", err.message));

    res.status(201).json(booking);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.get("/mine", authenticate, async (req, res) => {
  const bookings = await Booking.find({ userId: req.user.id })
    .sort("-createdAt")
    .populate("screeningId", "startTime");
  res.json(bookings);
});

async function loadOwnBooking(req, res) {
  if (!isId(req.params.id)) {
    res.status(400).json({ message: "Invalid booking id" });
    return null;
  }
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    res.status(404).json({ message: "Booking not found" });
    return null;
  }
  if (String(booking.userId) !== req.user.id && req.user.role === ROLES.CUSTOMER) {
    res.status(403).json({ message: "This is not your booking" });
    return null;
  }
  return booking;
}

router.get("/:id", authenticate, async (req, res) => {
  const booking = await loadOwnBooking(req, res);
  if (booking) res.json(booking);
});

// Returns a QR code (as a data URL) for a confirmed booking's ticket
router.get("/:id/ticket", authenticate, async (req, res) => {
  const booking = await loadOwnBooking(req, res);
  if (!booking) return;
  if (booking.status !== "confirmed") {
    return res.status(409).json({ message: "This booking is not valid for entry" });
  }
  const token = ticketToken.sign(booking._id.toString());
  const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ bookingId: booking._id.toString(), token }));
  res.json({ qrDataUrl });
});

// Ticketing staff / branch manager / admin: scan a QR code at the entrance
router.post(
  "/validate",
  authenticate,
  authorize(ROLES.TICKETING, ROLES.BRANCH_MANAGER, ROLES.ADMIN),
  async (req, res) => {
    const { bookingId, token } = req.body;
    if (!isId(bookingId) || typeof token !== "string") {
      return res.status(400).json({ message: "bookingId and token are required" });
    }
    if (!ticketToken.verify(bookingId, token)) {
      return res.status(400).json({ message: "Invalid ticket" });
    }
    const booking = await Booking.findById(bookingId).populate("screeningId");
    if (!booking || booking.status !== "confirmed") {
      return res.status(404).json({ message: "Booking not found or cancelled" });
    }
    const screening = booking.screeningId;
    if (req.user.role !== ROLES.ADMIN && String(screening.branchId) !== req.user.branchId) {
      return res.status(403).json({ message: "This ticket is for a different branch" });
    }
    if (booking.usedAt) {
      return res.status(409).json({ message: `Ticket already used at ${booking.usedAt.toISOString()}` });
    }
    booking.usedAt = new Date();
    await booking.save();
    res.json({ message: "Ticket valid - entry granted", seatLabels: booking.seatLabels });
  }
);

module.exports = router;