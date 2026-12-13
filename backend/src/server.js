require("dotenv").config();
const http = require("http");
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 9000;

async function start() {
  await connectDB(process.env.MONGO_URI);
  const server = http.createServer(app);
  // Socket.io will be attached to this server later
  server.listen(PORT, () => console.log(`API listening on port ${PORT}`));
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});