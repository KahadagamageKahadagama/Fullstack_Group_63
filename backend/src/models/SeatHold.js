const mongoose = require("mongoose");

const seatHoldSchema = new mongoose.Schema(
  {
    screeningId: { type: mongoose.Schema.Types.ObjectId, ref: "Screening", required: true },
    seatLabel: { type: String, required: true, trim: true, uppercase: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    guestId: { type: String, default: null }, // client-generated id for guest checkout
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

seatHoldSchema.pre("validate", function (next) {
  if (!this.userId && !this.guestId) {
    return next(new Error("A seat hold needs either userId or guestId"));
  }
  next();
});

seatHoldSchema.index({ screeningId: 1, seatLabel: 1 }, { unique: true });
seatHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("SeatHold", seatHoldSchema);