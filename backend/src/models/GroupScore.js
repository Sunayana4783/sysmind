const mongoose = require('mongoose');

/**
 * GroupScore — one record per member per day recording quiz attempt and score.
 * The leaderboard is computed by summing correct answers across all GroupScore
 * records for a group, grouped by user.
 */
const groupScoreSchema = new mongoose.Schema({
  group:   { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User',  required: true },
  day:     { type: Number, required: true, min: 1, max: 7 },
  date:    { type: Date,   required: true },

  // Answers submitted: { questionId: 'A' | 'B' | 'C' | 'D' }
  answers: { type: Map, of: String, default: {} },

  correct:    { type: Number, default: 0 }, // 0-5
  total:      { type: Number, default: 5 },
  score:      { type: Number, default: 0 }, // correct / total * 100
  submittedAt:{ type: Date, default: Date.now },
}, { timestamps: true });

// One attempt per member per day per group
groupScoreSchema.index({ group: 1, user: 1, day: 1 }, { unique: true });
// Leaderboard query
groupScoreSchema.index({ group: 1, user: 1 });

module.exports = mongoose.model('GroupScore', groupScoreSchema);
