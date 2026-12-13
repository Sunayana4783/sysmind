/**
 * Creates the initial admin account.
 * Run ONCE: node src/scripts/createAdmin.js
 *
 * Required .env variables:
 *   ADMIN_EMAIL    — admin email address
 *   ADMIN_PASSWORD — admin password (min 6 chars)
 *   ADMIN_USERNAME — admin display name
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

async function createAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_USERNAME } = process.env;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_USERNAME) {
    console.error('ERROR: Set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_USERNAME in .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (existing) {
    if (existing.role === 'admin') {
      console.log('Admin account already exists:', ADMIN_EMAIL);
    } else {
      existing.role = 'admin';
      existing.accountStatus = 'active';
      existing.isVerified = true;
      await existing.save();
      console.log('Existing user promoted to admin:', ADMIN_EMAIL);
    }
    await mongoose.disconnect();
    return;
  }

  const admin = await User.create({
    username: ADMIN_USERNAME,
    email: ADMIN_EMAIL.toLowerCase(),
    password: ADMIN_PASSWORD,
    role: 'admin',
    accountStatus: 'active',
    isVerified: true,
  });

  console.log('Admin account created successfully:');
  console.log('  ID:    ', admin._id.toString());
  console.log('  Email: ', admin.email);
  console.log('  Role:  ', admin.role);

  await mongoose.disconnect();
}

createAdmin().catch(err => { console.error(err); process.exit(1); });
