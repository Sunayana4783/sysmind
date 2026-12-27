const mongoose = require('mongoose');

/**
 * GroupMember — membership record linking a User to a Group.
 * Status: pending (invited) → accepted → declined
 * Role: creator | member
 */
const groupMemberSchema = new mongoose.Schema({
  group:  { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  user:   { type: mongoose.Schema.Types.ObjectId, ref: 'User',  required: true },
  role:   { type: String, enum: ['creator', 'member'], default: 'member' },
  status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },

  // When invite was accepted
  joinedAt: { type: Date },
}, { timestamps: true });

// One membership per user per group
groupMemberSchema.index({ group: 1, user: 1 }, { unique: true });
// Fast lookup of all groups a user is in
groupMemberSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('GroupMember', groupMemberSchema);
