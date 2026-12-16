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
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed" },
    paymentReference: { type: String, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bookingSchema.index({ screeningId: 1, status: 1 });
bookingSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);