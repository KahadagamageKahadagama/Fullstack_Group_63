const mongoose = require("mongoose");

// Mongo can take a few seconds to start inside Docker, so retry a few times
async function connectDB(uri, retries = 10) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await mongoose.connect(uri);
      console.log("MongoDB connected");
      return;
    } catch (err) {
      console.log(`MongoDB not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
  throw new Error("Could not connect to MongoDB");
}

module.exports = connectDB;