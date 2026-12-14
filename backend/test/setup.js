process.env.NODE_ENV = "test";
require("dotenv").config();
const mongoose = require("mongoose");

const TEST_URI = process.env.MONGO_URI_TEST;

exports.mochaHooks = {
  async beforeAll() {
    this.timeout(20000);
    if (!TEST_URI) throw new Error("MONGO_URI_TEST is not set - check compose.yaml");
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_URI);
    }
  },

  async afterEach() {
    const collections = await mongoose.connection.db.collections();
    for (const collection of collections) {
      await collection.deleteMany({});
    }
  },

  async afterAll() {
    await mongoose.connection.close();
  },
};