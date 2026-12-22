const express = require("express");
const Movie = require("../models/Movie");
const Screening = require("../models/Screening");
const { ROLES } = require("../constants/roles");
const { authenticate, authorize } = require("../middleware/auth");
const pick = require("../utils/pick");
const isId = require("../utils/isId");
const sendWriteError = require("../utils/sendWriteError");
const tmdbService = require("../services/tmdbService");

const router = express.Router();

const STATUSES = ["coming_soon", "now_showing", "archived"];
const MOVIE_FIELDS = [
  "title", "synopsis", "durationMinutes", "genres", "language", "classification",
  "releaseDate", "posterUrl", "trailerUrl", "status", "tmdbId",
];

// Admin-only: search TMDB for movies to import. Nothing is saved here -
// this just returns candidates for the admin to review.
router.get("/tmdb/search", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  const { query } = req.query;
  if (typeof query !== "string" || !query.trim()) {
    return res.status(400).json({ message: "A search query is required" });
  }
  try {
    const results = await tmdbService.search(query.trim());
    res.json(results);
  } catch (err) {
    res.status(502).json({ message: err.message });
  }
});

// Admin-only: fetch full TMDB details for one movie (for the import preview)
router.get("/tmdb/:tmdbId", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const details = await tmdbService.getDetails(req.params.tmdbId);
    res.json(details);
  } catch (err) {
    res.status(502).json({ message: err.message });
  }
});

router.get("/", async (req, res) => {
  const filter = { status: { $ne: "archived" } };
  if (typeof req.query.status === "string" && STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }
  res.json(await Movie.find(filter).sort("title"));
});

router.get("/:id", async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid movie id" });
  const movie = await Movie.findById(req.params.id);
  if (!movie) return res.status(404).json({ message: "Movie not found" });
  res.json(movie);
});

router.post("/", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const movie = await Movie.create(pick(req.body, MOVIE_FIELDS));
    res.status(201).json(movie);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.put("/:id", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid movie id" });
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ message: "Movie not found" });
    movie.set(pick(req.body, MOVIE_FIELDS));
    await movie.save();
    res.json(movie);
  } catch (err) {
    sendWriteError(res, err);
  }
});

router.delete("/:id", authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid movie id" });
    if (await Screening.exists({ movieId: req.params.id })) {
      return res.status(409).json({ message: "This movie has screenings. Archive it instead (set status to archived)." });
    }
    const movie = await Movie.findByIdAndDelete(req.params.id);
    if (!movie) return res.status(404).json({ message: "Movie not found" });
    res.json({ message: "Movie deleted" });
  } catch (err) {
    sendWriteError(res, err);
  }
});

module.exports = router;