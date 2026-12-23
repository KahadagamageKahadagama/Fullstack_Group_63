const express = require("express");
const Screening = require("../models/Screening");
const Booking = require("../models/Booking");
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

    // Seats sold + revenue per upcoming screening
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

module.exports = router;