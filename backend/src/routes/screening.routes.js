const express = require("express");
const Screening = require("../models/Screening");
const Movie = require("../models/Movie");
const Auditorium = require("../models/Auditorium");
const Booking = require("../models/Booking");
const { ROLES } = require("../constants/roles");
const { authenticate, authorize, branchScope } = require("../middleware/auth");
const loadBranchResource = require("../middleware/loadBranchResource");
const isId = require("../utils/isId");
const sendWriteError = require("../utils/sendWriteError");

const router = express.Router();

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.BRANCH_MANAGER];
const CLEANING_BUFFER_MINUTES = 15;
const SRI_LANKA_OFFSET = "+05:30";
const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(value) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pricesAreValid(auditorium, prices) {
  if (!prices || typeof prices.standard !== "number" || prices.standard < 0) return false;
  const hasPremium = auditorium.rows.some((row) => row.seatClass === "premium");
  if (hasPremium && (typeof prices.premium !== "number" || prices.premium < 0)) return false;
  return true;
}

function findClash(auditoriumId, startTime, endTime, excludeId) {
  const query = {
    auditoriumId,
    status: "scheduled",
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };
  if (excludeId) query._id = { $ne: excludeId };
  return Screening.findOne(query);
}

function withDetails(query) {
  return query
    .populate("movieId", "title posterUrl durationMinutes classification")
    .populate("auditoriumId", "name type")
    .populate("branchId", "name city");
}

router.get("/", async (req, res) => {
  const filter = { status: "scheduled" };
  if (isId(req.query.movieId)) filter.movieId = req.query.movieId;
  if (isId(req.query.branchId)) filter.branchId = req.query.branchId;

  const now = Date.now();
  filter.startTime = { $gte: new Date(now) };
  if (typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) {
    const dayStart = new Date(`${req.query.date}T00:00:00${SRI_LANKA_OFFSET}`);
    if (!Number.isNaN(dayStart.getTime())) {
      filter.startTime = {
        $gte: new Date(Math.max(dayStart.getTime(), now)),
        $lt: new Date(dayStart.getTime() + DAY_MS),
      };
    }
  }
  res.json(await withDetails(Screening.find(filter).sort("startTime")));
});

router.get("/:id", async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid screening id" });
  const screening = await withDetails(Screening.findById(req.params.id));
  if (!screening) return res.status(404).json({ message: "Screening not found" });
  res.json(screening);
});

// Branch manager / admin: who booked seats for this screening. Shows both
// registered-user and guest bookings, since Booking records either.
router.get(
  "/:id/bookings",
  authenticate,
  authorize(...MANAGE_ROLES),
  loadBranchResource(Screening, "Screening"),
  async (req, res) => {
    const bookings = await Booking.find({ screeningId: req.resource._id })
      .sort("-createdAt")
      .populate("userId", "name email");
    res.json(
      bookings.map((b) => ({
        _id: b._id,
        customerName: b.userId ? b.userId.name : b.guestName,
        customerEmail: b.userId ? b.userId.email : b.guestEmail,
        isGuest: !b.userId,
        seatLabels: b.seatLabels,
        totalAmount: b.totalAmount,
        status: b.status,
        paymentReference: b.paymentReference,
        usedAt: b.usedAt,
        createdAt: b.createdAt,
      }))
    );
  }
);

router.post(
  "/",
  authenticate,
  authorize(...MANAGE_ROLES),
  branchScope((req) => req.body.branchId),
  async (req, res) => {
    try {
      const { movieId, branchId, auditoriumId, startTime, prices } = req.body;
      if (![movieId, branchId, auditoriumId].every(isId)) {
        return res.status(400).json({ message: "movieId, branchId and auditoriumId are required" });
      }
      const start = parseDate(startTime);
      if (!start || start <= new Date()) {
        return res.status(400).json({ message: "startTime must be a valid future date and time" });
      }
      const movie = await Movie.findById(movieId);
      if (!movie || movie.status === "archived") {
        return res.status(400).json({ message: "Movie not found or archived" });
      }
      const auditorium = await Auditorium.findOne({ _id: auditoriumId, branchId, isActive: true });
      if (!auditorium) {
        return res.status(400).json({ message: "Active auditorium not found in this branch" });
      }
      if (!pricesAreValid(auditorium, prices)) {
        return res.status(400).json({ message: "Valid prices are required for every seat class in this auditorium" });
      }

      const end = new Date(start.getTime() + (movie.durationMinutes + CLEANING_BUFFER_MINUTES) * 60000);
      if (await findClash(auditoriumId, start, end)) {
        return res.status(409).json({ message: "Another screening overlaps this time in the same auditorium" });
      }

      const screening = await Screening.create({
        movieId,
        branchId,
        auditoriumId,
        startTime: start,
        endTime: end,
        prices: { standard: prices.standard, premium: prices.premium },
      });
      res.status(201).json(screening);
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

router.put(
  "/:id",
  authenticate,
  authorize(...MANAGE_ROLES),
  loadBranchResource(Screening, "Screening"),
  async (req, res) => {
    try {
      const screening = req.resource;
      if (screening.status === "cancelled") {
        return res.status(409).json({ message: "A cancelled screening cannot be edited" });
      }

      const start = req.body.startTime !== undefined ? parseDate(req.body.startTime) : screening.startTime;
      if (!start || start <= new Date()) {
        return res.status(400).json({ message: "startTime must be a valid future date and time" });
      }
      if (req.body.auditoriumId !== undefined && !isId(req.body.auditoriumId)) {
        return res.status(400).json({ message: "Invalid auditoriumId" });
      }
      const auditoriumId = req.body.auditoriumId !== undefined ? req.body.auditoriumId : screening.auditoriumId;

      const auditorium = await Auditorium.findOne({ _id: auditoriumId, branchId: screening.branchId, isActive: true });
      if (!auditorium) {
        return res.status(400).json({ message: "Active auditorium not found in this branch" });
      }
      const prices = req.body.prices !== undefined ? req.body.prices : screening.prices;
      if (!pricesAreValid(auditorium, prices)) {
        return res.status(400).json({ message: "Valid prices are required for every seat class in this auditorium" });
      }

      const movie = await Movie.findById(screening.movieId);
      const end = new Date(start.getTime() + (movie.durationMinutes + CLEANING_BUFFER_MINUTES) * 60000);
      if (await findClash(auditorium._id, start, end, screening._id)) {
        return res.status(409).json({ message: "Another screening overlaps this time in the same auditorium" });
      }

      screening.set({
        startTime: start,
        endTime: end,
        auditoriumId: auditorium._id,
        prices: { standard: prices.standard, premium: prices.premium },
      });
      await screening.save();
      res.json(screening);
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

router.patch(
  "/:id/cancel",
  authenticate,
  authorize(...MANAGE_ROLES),
  loadBranchResource(Screening, "Screening"),
  async (req, res) => {
    try {
      req.resource.status = "cancelled";
      await req.resource.save();
      res.json(req.resource);
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

router.delete(
  "/:id",
  authenticate,
  authorize(...MANAGE_ROLES),
  loadBranchResource(Screening, "Screening"),
  async (req, res) => {
    try {
      await req.resource.deleteOne();
      res.json({ message: "Screening deleted" });
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

module.exports = router;