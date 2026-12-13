require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const Branch = require("./models/Branch");
const User = require("./models/User");
const { ROLES } = require("./constants/roles");

async function seed() {
  await connectDB(process.env.MONGO_URI);

  const branch = await Branch.findOneAndUpdate(
    { name: "Colombo City Cinema" },
    { name: "Colombo City Cinema", city: "Colombo", address: "Galle Road, Colombo 03", phone: "0112345678" },
    { upsert: true, new: true }
  );

  const passwordHash = await bcrypt.hash("Password@123", 10);
  const users = [
    { name: "Head Office Admin", email: "admin@cinema.lk", role: ROLES.ADMIN },
    { name: "Colombo Manager", email: "manager.colombo@cinema.lk", role: ROLES.BRANCH_MANAGER, branchId: branch._id },
  ];
  for (const u of users) {
    await User.findOneAndUpdate({ email: u.email }, { ...u, passwordHash }, { upsert: true, runValidators: true });
  }

  console.log("Seeded. Dev logins use password: Password@123");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});