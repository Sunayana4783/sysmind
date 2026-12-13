/**
 * Creates all required MongoDB indexes for the new collections.
 * Run once: node src/scripts/createIndexes.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');

async function createIndexes() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  // feedbacks
  await db.collection('feedbacks').createIndexes([
    { key: { userId: 1, createdAt: -1 } },
    { key: { status: 1 } },
    { key: { ticketId: 1 }, unique: true },
    { key: { createdAt: -1 } },
  ]);

  // ticketmessages
  await db.collection('ticketmessages').createIndexes([
    { key: { ticketId: 1, createdAt: 1 } },
  ]);

  // notifications
  await db.collection('notifications').createIndexes([
    { key: { recipientId: 1, createdAt: -1 } },
    { key: { recipientId: 1, isRead: 1 } },
  ]);

  // usersessions
  await db.collection('usersessions').createIndexes([
    { key: { userId: 1, loginAt: -1 } },
    { key: { status: 1, lastActivityAt: 1 } },
  ]);

  // users — existing, but add accountStatus index
  await db.collection('users').createIndex({ accountStatus: 1 });
  await db.collection('users').createIndex({ role: 1 });

  console.log('All indexes created successfully.');
  await mongoose.disconnect();
}

createIndexes().catch(err => { console.error(err); process.exit(1); });
