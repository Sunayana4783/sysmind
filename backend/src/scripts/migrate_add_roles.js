/**
 * Migration: Add role='user' and accountStatus='active' to all existing users.
 * Run ONCE: node src/scripts/migrate_add_roles.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');

async function migrate() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const users = db.collection('users');

  const result = await users.updateMany(
    { role: { $exists: false } },
    { $set: { role: 'user', accountStatus: 'active' } }
  );

  console.log(`Migration complete. Updated ${result.modifiedCount} users.`);
  await mongoose.disconnect();
}

migrate().catch(err => { console.error(err); process.exit(1); });
