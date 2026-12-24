const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth.routes");
const branchRoutes = require("./routes/branch.routes");
const userRoutes = require("./routes/user.routes");
const movieRoutes = require("./routes/movie.routes");
const auditoriumRoutes = require("./routes/auditorium.routes");
const screeningRoutes = require("./routes/screening.routes");
const seatRoutes = require("./routes/seat.routes");
const bookingRoutes = require("./routes/booking.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const reviewRoutes = require("./routes/review.routes");

const app = express();

app.use(cors({ origin: (process.env.CORS_ORIGINS || "").split(",") }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/users", userRoutes);
app.use("/api/movies", movieRoutes);
app.use("/api/auditoriums", auditoriumRoutes);
app.use("/api/screenings", screeningRoutes);
app.use("/api/screenings", seatRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reviews", reviewRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

module.exports = app;