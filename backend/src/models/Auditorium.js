const mongoose = require("mongoose");

const rowSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, uppercase: true, maxlength: 3 },
    seatCount: { type: Number, required: true, min: 1, max: 40 },
    seatClass: { type: String, enum: ["standard", "premium"], default: "standard" },
    // Visual seat arrangement for this row. "standard" is a plain row;
    // "center-aisle" splits the row into two blocks with a walkway;
    // "couples" pairs seats together (e.g. sofa seating) with a gap
    // between each pair. Purely a rendering concern - seatCount still
    // counts individual seats either way.
    layout: { type: String, enum: ["standard", "center-aisle", "couples"], default: "standard" },
  },
  { _id: false }
);

const auditoriumSchema = new mongoose.Schema(
  {
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["standard", "premium", "vip", "large_format"],
      default: "standard",
    },
    rows: {
      type: [rowSchema],
      validate: [
        {
          validator: (rows) => rows.length >= 1 && rows.length <= 26,
          message: "An auditorium needs between 1 and 26 rows",
        },
        {
          validator: (rows) => new Set(rows.map((r) => r.label)).size === rows.length,
          message: "Row labels must be unique",
        },
      ],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

auditoriumSchema.virtual("capacity").get(function () {
  return (this.rows || []).reduce((sum, row) => sum + row.seatCount, 0);
});

auditoriumSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Auditorium", auditoriumSchema);