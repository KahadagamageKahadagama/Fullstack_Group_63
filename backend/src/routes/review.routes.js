const express = require("express");
const Review = require("../models/Review");
const Screening = require("../models/Screening");
const Booking = require("../models/Booking");
const { authenticate, authorize } = require("../middleware/auth");
const { ROLES } = require("../constants/roles");
const isId = require("../utils/isId");
const sendWriteError = require("../utils/sendWriteError");

const router = express.Router();

// Customer leaves a review for a movie they have a confirmed booking for.
// The branchId is derived from that booking, not chosen by the customer -
// it ties the review to wherever they actually watched it.
router.post("/", authenticate, async (req, res) => {
  try {
    const { movieId, rating, comment } = req.body;
    if (!isId(movieId)) return res.status(400).json({ message: "Invalid movie id" });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be an integer from 1 to 5" });
    }

    const screeningIds = await Screening.find({ movieId }).distinct("_id");
    const booking = await Booking.findOne({
      userId: req.user.id,
      screeningId: { $in: screeningIds },
      status: "confirmed",
    }).populate("screeningId", "branchId");

    if (!booking) {
      return res.status(403).json({ message: "You can only review movies you have booked a ticket for" });
    }
    if (await Review.exists({ movieId, userId: req.user.id })) {
      return res.status(409).json({ message: "You have already reviewed this movie" });
    }

    const review = await Review.create({
      movieId,
      userId: req.user.id,
      branchId: booking.screeningId.branchId,
      rating,
      comment: typeof comment === "string" ? comment.trim() : undefined,
    });
    res.status(201).json(review);
  } catch (err) {
    sendWriteError(res, err);
  }
});

// Public: visible reviews for a movie, with the average rating
router.get("/movie/:movieId", async (req, res) => {
  if (!isId(req.params.movieId)) return res.status(400).json({ message: "Invalid movie id" });
  const reviews = await Review.find({ movieId: req.params.movieId, isHidden: false })
    .sort("-createdAt")
    .populate("userId", "name");
  const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null;
  res.json({
    average: average !== null ? Math.round(average * 10) / 10 : null,
    count: reviews.length,
    reviews: reviews.map((r) => ({
      _id: r._id,
      rating: r.rating,
      comment: r.comment,
      reviewerName: r.userId?.name || "Customer",
      createdAt: r.createdAt,
    })),
  });
});

// Branch manager / admin: all reviews for their branch, hidden included
router.get(
  "/branch/:branchId",
  authenticate,
  authorize(ROLES.BRANCH_MANAGER, ROLES.ADMIN),
  async (req, res) => {
    if (!isId(req.params.branchId)) return res.status(400).json({ message: "Invalid branch id" });
    if (req.user.role !== ROLES.ADMIN && req.params.branchId !== req.user.branchId) {
      return res.status(403).json({ message: "You can only view reviews for your own branch" });
    }
    const reviews = await Review.find({ branchId: req.params.branchId })
      .sort("-createdAt")
      .populate("movieId", "title")
      .populate("userId", "name email");
    res.json(
      reviews.map((r) => ({
        _id: r._id,
        movieTitle: r.movieId?.title || "Unknown",
        reviewerName: r.userId?.name || "Customer",
        reviewerEmail: r.userId?.email || "",
        rating: r.rating,
        comment: r.comment,
        isHidden: r.isHidden,
        createdAt: r.createdAt,
      }))
    );
  }
);

// Branch manager / admin: hide or unhide a review in their own branch
router.patch(
  "/:id/visibility",
  authenticate,
  authorize(ROLES.BRANCH_MANAGER, ROLES.ADMIN),
  async (req, res) => {
    try {
      if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid review id" });
      const review = await Review.findById(req.params.id);
      if (!review) return res.status(404).json({ message: "Review not found" });
      if (req.user.role !== ROLES.ADMIN && String(review.branchId) !== req.user.branchId) {
        return res.status(403).json({ message: "You can only moderate reviews for your own branch" });
      }
      review.isHidden = Boolean(req.body.isHidden);
      await review.save();
      res.json({ _id: review._id, isHidden: review.isHidden });
    } catch (err) {
      sendWriteError(res, err);
    }
  }
);

module.exports = router;