const mongoose = require('mongoose');

const userSessionSchema = new mongoose.Schema({
  userId:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  loginAt:        { type: Date, default: Date.now },
  logoutAt:       { type: Date, default: null },
  lastActivityAt: { type: Date, default: Date.now },
  status:         { type: String, enum: ['active', 'ended', 'expired'], default: 'active' },
  durationSeconds:{ type: Number, default: null },
}, { timestamps: true });

userSessionSchema.index({ userId: 1, loginAt: -1 });
userSessionSchema.index({ status: 1, lastActivityAt: 1 });

module.exports = mongoose.model('UserSession', userSessionSchema);
