const mongoose = require("mongoose");

const httpUrl = {
  validator: (value) => !value || /^https?:\/\//i.test(value),
  message: "Must be an http(s) URL",
};

const castMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    character: { type: String, trim: true },
    photoUrl: { type: String, trim: true, validate: httpUrl },
  },
  { _id: false }
);

const movieSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    synopsis: { type: String, trim: true, maxlength: 2000 },
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    genres: [{ type: String, trim: true }],
    cast: [castMemberSchema],
    director: { type: String, trim: true },
    language: { type: String, trim: true, default: "English" },
    classification: { type: String, trim: true },
    releaseDate: { type: Date },
    posterUrl: { type: String, trim: true, validate: httpUrl },
    trailerUrl: { type: String, trim: true, validate: httpUrl },
    status: {
      type: String,
      enum: ["coming_soon", "now_showing", "archived"],
      default: "coming_soon",
    },
    tmdbId: { type: Number },
  },
  { timestamps: true }
);

movieSchema.index({ tmdbId: 1 }, { unique: true, partialFilterExpression: { tmdbId: { $type: "number" } } });
movieSchema.index({ status: 1, title: 1 });

module.exports = mongoose.model("Movie", movieSchema);