const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: "Movie", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000 },
    isHidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// One review per customer per movie
reviewSchema.index({ movieId: 1, userId: 1 }, { unique: true });
reviewSchema.index({ branchId: 1 });

module.exports = mongoose.model("Review", reviewSchema);