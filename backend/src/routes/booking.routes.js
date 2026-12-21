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
const { authenticate, optionalAuth, authorize } = require("../middleware/auth");
const { ROLES } = require("../constants/roles");
const paymentService = require("../services/paymentService");
const ticketToken = require("../utils/ticketToken");
const emailService = require("../services/emailService");
const resolveIdentity = require("../utils/resolveIdentity");

const router = express.Router();
const CANCELLATION_HOURS = 2;

function releaseHolds(screeningId, seatLabels) {
  return SeatHold.deleteMany({ screeningId, seatLabel: { $in: seatLabels } });
}

// Logged-in customers and guests both book here. A guest supplies
// guestName/guestEmail instead of a JWT, and X-Guest-Id ties their earlier
// seat holds to this request.
router.post("/", optionalAuth, async (req, res) => {
  try {
    const identity = resolveIdentity(req);
    if (!identity) return res.status(400).json({ message: "A login or guest session is required" });

    const { screeningId, seatLabels, cardNumber, guestName, guestEmail } = req.body;
    if (!isId(screeningId) || !Array.isArray(seatLabels) || seatLabels.length === 0) {
      return res.status(400).json({ message: "screeningId and a non-empty seatLabels array are required" });
    }
    if (identity.kind === "guest") {
      if (!guestName || !guestEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(guestEmail)) {
        return res.status(400).json({ message: "Guest checkout needs a name and a valid email" });
      }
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

    const holdFilter = { screeningId, seatLabel: { $in: labels }, expiresAt: { $gt: new Date() } };
    holdFilter[identity.kind === "user" ? "userId" : "guestId"] = identity.id;
    const holds = await SeatHold.find(holdFilter);
    if (holds.length !== labels.length) {
      return res.status(409).json({ message: "One or more seats are no longer held by you. Please reselect your seats." });
    }

    const totalAmount = labels.reduce((sum, label) => {
      const seatClass = seatInfo.get(label);
      return sum + (seatClass === "premium" ? screening.prices.premium : screening.prices.standard);
    }, 0);

    const payment = await paymentService.charge({ amount: totalAmount, cardNumber });
    if (!payment.success) {
      await releaseHolds(screeningId, labels);
      req.app.get("io")?.to(`screening:${screeningId}`).emit("seats-released", { seatLabels: labels });
      return res.status(402).json({ message: payment.message || "Payment was declined" });
    }

    const booking = await Booking.create({
      screeningId,
      userId: identity.kind === "user" ? identity.id : undefined,
      guestName: identity.kind === "guest" ? guestName : undefined,
      guestEmail: identity.kind === "guest" ? String(guestEmail).toLowerCase() : undefined,
      seatLabels: labels,
      totalAmount,
      paymentReference: payment.reference,
    });
    await releaseHolds(screeningId, labels);
    req.app.get("io")?.to(`screening:${screeningId}`).emit("seats-booked", { seatLabels: labels });

    const recipientEmail =
      identity.kind === "guest" ? guestEmail : await User.findById(identity.id).then((u) => u?.email);

    if (recipientEmail) {
      (async () => {
        const token = ticketToken.sign(booking._id.toString());
        const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ bookingId: booking._id.toString(), token }));
        return emailService.sendBookingConfirmation({
          to: recipientEmail,
          seatLabels: labels,
          totalAmount,
          paymentReference: payment.reference,
          qrDataUrl,
        });
      })().catch((err) => console.error("Failed to send booking email:", err.message));
    }

    res.status(201).json(booking);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.post(
  "/walk-in",
  authenticate,
  authorize(ROLES.TICKETING, ROLES.ADMIN),
  async (req, res) => {
    try {
      const { screeningId, seatLabels, customerEmail } = req.body;
      if (!isId(screeningId) || !Array.isArray(seatLabels) || seatLabels.length === 0) {
        return res.status(400).json({ message: "screeningId and a non-empty seatLabels array are required" });
      }
      const labels = [...new Set(seatLabels.map((l) => String(l).toUpperCase()))];

      const screening = await Screening.findById(screeningId);
      if (!screening || screening.status === "cancelled") {
        return res.status(404).json({ message: "Screening not found" });
      }
      if (req.user.role !== ROLES.ADMIN && String(screening.branchId) !== req.user.branchId) {
        return res.status(403).json({ message: "You can only sell tickets for your own branch" });
      }
      if (screening.startTime <= new Date()) {
        return res.status(409).json({ message: "This screening has already started" });
      }

      const auditorium = await Auditorium.findById(screening.auditoriumId);
      const seatInfo = new Map(expandSeats(auditorium.rows).map((s) => [s.label, s.seatClass]));
      for (const label of labels) {
        if (!seatInfo.has(label)) return res.status(400).json({ message: `Seat ${label} does not exist` });
      }

      const heldLabels = [];
      try {
        for (const label of labels) {
          if (await Booking.exists({ screeningId, status: "confirmed", seatLabels: label })) {
            throw new Error(`Seat ${label} is already booked`);
          }
          await SeatHold.deleteOne({ screeningId, seatLabel: label, expiresAt: { $lte: new Date() } });
          await SeatHold.create({
            screeningId,
            seatLabel: label,
            userId: req.user.id,
            expiresAt: new Date(Date.now() + 60000),
          });
          heldLabels.push(label);
        }
      } catch (err) {
        await releaseHolds(screeningId, heldLabels);
        const message = err.code === 11000 ? "One of these seats was just taken" : err.message;
        return res.status(409).json({ message });
      }

      const totalAmount = labels.reduce((sum, label) => {
        const seatClass = seatInfo.get(label);
        return sum + (seatClass === "premium" ? screening.prices.premium : screening.prices.standard);
      }, 0);

      const booking = await Booking.create({
        screeningId,
        userId: req.user.id,
        seatLabels: labels,
        totalAmount,
        paymentReference: "COUNTER",
      });
      await releaseHolds(screeningId, labels);
      req.app.get("io")?.to(`screening:${screeningId}`).emit("seats-booked", { seatLabels: labels });

      const token = ticketToken.sign(booking._id.toString());
      const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ bookingId: booking._id.toString(), token }));

      if (customerEmail) {
        emailService
          .sendBookingConfirmation({ to: customerEmail, seatLabels: labels, totalAmount, paymentReference: "COUNTER", qrDataUrl })
          .catch((err) => console.error("Failed to send walk-in email:", err.message));
      }

      res.status(201).json({ booking, qrDataUrl });
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

router.get("/mine", authenticate, async (req, res) => {
  const bookings = await Booking.find({ userId: req.user.id })
    .sort("-createdAt")
    .populate("screeningId", "startTime");
  res.json(bookings);
});

// A registered booking is only visible to its owner (or non-customer
// staff). A guest booking has no owner account, so anyone holding its id -
// effectively the ticket link emailed to the guest - can view it. That is a
// known, deliberate tradeoff of guest checkout with no account to log into.
async function loadBookingForView(req, res) {
  if (!isId(req.params.id)) {
    res.status(400).json({ message: "Invalid booking id" });
    return null;
  }
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    res.status(404).json({ message: "Booking not found" });
    return null;
  }
  if (booking.userId && (!req.user || (String(booking.userId) !== req.user.id && req.user.role === ROLES.CUSTOMER))) {
    res.status(403).json({ message: "This is not your booking" });
    return null;
  }
  return booking;
}

router.get("/:id", optionalAuth, async (req, res) => {
  const booking = await loadBookingForView(req, res);
  if (booking) res.json(booking);
});

router.get("/:id/ticket", optionalAuth, async (req, res) => {
  const booking = await loadBookingForView(req, res);
  if (!booking) return;
  if (booking.status !== "confirmed") {
    return res.status(409).json({ message: "This booking is not valid for entry" });
  }
  const token = ticketToken.sign(booking._id.toString());
  const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ bookingId: booking._id.toString(), token }));
  res.json({ qrDataUrl });
});

// Cancellation requires a real account - a guest with no login contacts the
// branch directly, which is explained in the UI.
router.patch("/:id/cancel", authenticate, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid booking id" });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    if (String(booking.userId) !== req.user.id && req.user.role === ROLES.CUSTOMER) {
      return res.status(403).json({ message: "This is not your booking" });
    }
    if (booking.status !== "confirmed") {
      return res.status(409).json({ message: "This booking is already cancelled" });
    }
    const screening = await Screening.findById(booking.screeningId);
    if (!screening) return res.status(404).json({ message: "Screening not found" });

    const hoursUntilShow = (screening.startTime.getTime() - Date.now()) / 3600000;
    if (hoursUntilShow < CANCELLATION_HOURS) {
      return res.status(409).json({ message: `Cancellations must be made at least ${CANCELLATION_HOURS} hours before the screening` });
    }

    booking.status = "cancelled";
    await booking.save();
    await paymentService.refund({ reference: booking.paymentReference, amount: booking.totalAmount });

    req.app.get("io")?.to(`screening:${booking.screeningId}`).emit("seats-released", { seatLabels: booking.seatLabels });
    res.json(booking);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.post(
  "/validate",
  authenticate,
  authorize(ROLES.TICKETING, ROLES.ADMIN),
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