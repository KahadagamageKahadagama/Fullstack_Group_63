const mongoose = require("mongoose");

const screeningSchema = new mongoose.Schema(
  {
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: "Movie", required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
    auditoriumId: { type: mongoose.Schema.Types.ObjectId, ref: "Auditorium", required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true }, // start + movie length + cleaning buffer
    prices: {
      // Prices in LKR, per seat class
      standard: { type: Number, required: true, min: 0 },
      premium: { type: Number, min: 0 },
    },
    status: { type: String, enum: ["scheduled", "cancelled"], default: "scheduled" },
  },
  { timestamps: true }
);

screeningSchema.index({ auditoriumId: 1, startTime: 1 });
screeningSchema.index({ branchId: 1, startTime: 1 });
screeningSchema.index({ movieId: 1, startTime: 1 });

module.exports = mongoose.model("Screening", screeningSchema);  