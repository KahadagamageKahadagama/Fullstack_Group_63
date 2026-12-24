const express = require("express");
const Screening = require("../models/Screening");
const Booking = require("../models/Booking");
const Branch = require("../models/Branch");
const { authenticate, authorize, branchScope } = require("../middleware/auth");
const { ROLES } = require("../constants/roles");
const isId = require("../utils/isId");

const router = express.Router();

const DAY_MS = 24 * 60 * 60 * 1000;

router.get(
  "/:branchId",
  authenticate,
  authorize(ROLES.BRANCH_MANAGER, ROLES.ADMIN),
  branchScope((req) => req.params.branchId),
  async (req, res) => {
    if (!isId(req.params.branchId)) return res.status(400).json({ message: "Invalid branch id" });
    const branchId = req.params.branchId;

    const now = new Date();
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    const weekAhead = new Date(now.getTime() + 7 * DAY_MS);
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);

    const upcoming = await Screening.find({
      branchId,
      status: "scheduled",
      startTime: { $gte: now, $lte: weekAhead },
    })
      .sort("startTime")
      .populate("movieId", "title")
      .populate("auditoriumId", "name rows");

    const todayCount = upcoming.filter((s) => s.startTime <= todayEnd).length;

    const screeningIds = upcoming.map((s) => s._id);
    const perScreening = await Booking.aggregate([
      { $match: { screeningId: { $in: screeningIds }, status: "confirmed" } },
      { $group: { _id: "$screeningId", seats: { $sum: { $size: "$seatLabels" } }, revenue: { $sum: "$totalAmount" } } },
    ]);
    const statsByScreening = new Map(perScreening.map((p) => [String(p._id), p]));

    const screenings = upcoming.map((s) => {
      const auditorium = s.auditoriumId;
      const capacity = (auditorium?.rows || []).reduce((sum, r) => sum + r.seatCount, 0);
      const stats = statsByScreening.get(String(s._id)) || { seats: 0, revenue: 0 };
      return {
        screeningId: s._id,
        movieTitle: s.movieId?.title || "Unknown",
        auditoriumName: auditorium?.name || "Unknown",
        startTime: s.startTime,
        capacity,
        seatsSold: stats.seats,
        occupancyPct: capacity ? Math.round((stats.seats / capacity) * 100) : 0,
        revenue: stats.revenue,
      };
    });

    const allScreeningIds = await Screening.find({ branchId }).distinct("_id");
    const weekAgg = await Booking.aggregate([
      { $match: { screeningId: { $in: allScreeningIds }, status: "confirmed", createdAt: { $gte: weekAgo } } },
      { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: "$totalAmount" } } },
    ]);
    const week = weekAgg[0] || { count: 0, revenue: 0 };

    res.json({
      todayCount,
      upcomingCount: upcoming.length,
      weekBookingsCount: week.count,
      weekRevenue: week.revenue,
      screenings,
    });
  }
);

router.get(
  "/:branchId/revenue",
  authenticate,
  authorize(ROLES.BRANCH_MANAGER, ROLES.ADMIN),
  branchScope((req) => req.params.branchId),
  async (req, res) => {
    if (!isId(req.params.branchId)) return res.status(400).json({ message: "Invalid branch id" });
    const branchId = req.params.branchId;
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const since = new Date(Date.now() - days * DAY_MS);

    const screeningIds = await Screening.find({ branchId }).distinct("_id");
    const bookings = await Booking.find({
      screeningId: { $in: screeningIds },
      status: "confirmed",
      createdAt: { $gte: since },
    }).populate({ path: "screeningId", select: "movieId", populate: { path: "movieId", select: "title" } });

    const dailyMap = new Map();
    const movieMap = new Map();

    for (const b of bookings) {
      const dayKey = b.createdAt.toISOString().slice(0, 10);
      const dayEntry = dailyMap.get(dayKey) || { date: dayKey, revenue: 0, bookings: 0 };
      dayEntry.revenue += b.totalAmount;
      dayEntry.bookings += 1;
      dailyMap.set(dayKey, dayEntry);

      const movieTitle = b.screeningId?.movieId?.title || "Unknown";
      const movieEntry = movieMap.get(movieTitle) || { movieTitle, revenue: 0, seatsSold: 0 };
      movieEntry.revenue += b.totalAmount;
      movieEntry.seatsSold += b.seatLabels.length;
      movieMap.set(movieTitle, movieEntry);
    }

    const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    const topMovies = [...movieMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    const totalRevenue = bookings.reduce((sum, b) => sum + b.totalAmount, 0);

    res.json({ days, totalRevenue, totalBookings: bookings.length, daily, topMovies });
  }
);

// Admin-only: head-office view across every branch. Same shape of
// calculation as the single-branch revenue endpoint, just grouped by
// branch instead of by movie, so admin-app can reuse familiar patterns.
router.get("/admin/overview", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const since = new Date(Date.now() - days * DAY_MS);

  const branches = await Branch.find({ isActive: true }).sort("name");
  const screenings = await Screening.find({}, "branchId");
  const branchByScreening = new Map(screenings.map((s) => [String(s._id), String(s.branchId)]));

  const bookings = await Booking.find({ status: "confirmed", createdAt: { $gte: since } }).populate({
    path: "screeningId",
    select: "branchId movieId",
    populate: { path: "movieId", select: "title" },
  });

  const branchMap = new Map(branches.map((b) => [String(b._id), { branchId: b._id, branchName: b.name, revenue: 0, bookings: 0 }]));
  const movieMap = new Map();
  let totalRevenue = 0;

  for (const b of bookings) {
    const branchId = b.screeningId ? String(b.screeningId.branchId) : branchByScreening.get(String(b.screeningId));
    const entry = branchMap.get(branchId);
    if (entry) {
      entry.revenue += b.totalAmount;
      entry.bookings += 1;
    }
    totalRevenue += b.totalAmount;

    const movieTitle = b.screeningId?.movieId?.title || "Unknown";
    const movieEntry = movieMap.get(movieTitle) || { movieTitle, revenue: 0, seatsSold: 0 };
    movieEntry.revenue += b.totalAmount;
    movieEntry.seatsSold += b.seatLabels.length;
    movieMap.set(movieTitle, movieEntry);
  }

  const branchPerformance = [...branchMap.values()].sort((a, b) => b.revenue - a.revenue);
  const topMovies = [...movieMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

  res.json({
    days,
    totalRevenue,
    totalBookings: bookings.length,
    branchCount: branches.length,
    branchPerformance,
    topMovies,
  });
});

module.exports = router;