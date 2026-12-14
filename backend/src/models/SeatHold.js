const mongoose = require("mongoose");

const seatHoldSchema = new mongoose.Schema(
  {
    screeningId: { type: mongoose.Schema.Types.ObjectId, ref: "Screening", required: true },
    seatLabel: { type: String, required: true, trim: true, uppercase: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // When this hold auto-expires. The TTL index below deletes the document
    // once this time passes, with no extra cleanup code needed.
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

seatHoldSchema.index({ screeningId: 1, seatLabel: 1 }, { unique: true });
seatHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("SeatHold", seatHoldSchema);