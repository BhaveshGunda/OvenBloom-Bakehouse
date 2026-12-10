require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const password = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
  await User.findOneAndUpdate(
    { email: process.env.ADMIN_EMAIL },
    { name: process.env.ADMIN_NAME, email: process.env.ADMIN_EMAIL, password, role: "admin" },
    { upsert: true, new: true }
  );
  console.log("Admin account created/updated");
  await mongoose.disconnect();
}
run().catch(err => { console.error(err); process.exit(1); });
