const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    screeningId: { type: mongoose.Schema.Types.ObjectId, ref: "Screening", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    seatLabels: {
      type: [String],
      required: true,
      validate: { validator: (arr) => arr.length > 0, message: "At least one seat is required" },
    },
    status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed" },
    // TODO (payments session): totalAmount, paymentStatus, paymentReference
  },
  { timestamps: true }
);

bookingSchema.index({ screeningId: 1, status: 1 });

module.exports = mongoose.model("Booking", bookingSchema);