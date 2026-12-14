require("dotenv").config();
const http = require("http");
const { Server } = require("socket.io");
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 9000;

async function start() {
  await connectDB(process.env.MONGO_URI);

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: (process.env.CORS_ORIGINS || "").split(",") },
  });

  app.set("io", io);

  io.on("connection", (socket) => {
    // A client joins the "room" for the screening it's currently viewing,
    // so seat-lock events only go to people looking at that screening.
    socket.on("join-screening", (screeningId) => {
      if (typeof screeningId === "string") socket.join(`screening:${screeningId}`);
    });
    socket.on("leave-screening", (screeningId) => {
      if (typeof screeningId === "string") socket.leave(`screening:${screeningId}`);
    });
  });

  httpServer.listen(PORT, () => console.log(`API listening on port ${PORT}`));
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});