const mongoose = require('mongoose');

/**
 * Group — a study group created by a user.
 *
 * Lifecycle:
 *   lobby (3-day waiting period after creation, questions pre-generated)
 *   → active (quiz runs for `durationDays` days)
 *   → completed (archived, leaderboard frozen)
 */
const groupSchema = new mongoose.Schema({
  name: {
    type: String, required: true, trim: true,
    minlength: 3, maxlength: 60,
  },
  description: { type: String, trim: true, maxlength: 200, default: '' },

  // Creator
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  // Config (set at creation, immutable after)
  topics: [{
    type: String,
    enum: [
      'caching','load-balancing','system-architecture','scalability',
      'database-design','microservices','api-gateway','message-queues',
      'cdn','distributed-systems','reliability-patterns','estimation',
      'realtime-streaming','observability',
    ],
  }],
  difficulty: { type: String, enum: ['easy','medium','hard','mixed'], default: 'mixed' },
  durationDays: { type: Number, min: 1, max: 7, default: 7 }, // max 7 days
  questionsPerDay: { type: Number, default: 5 },

  // Timing (set when creator confirms group is ready)
  lobbyEndsAt: { type: Date },   // 3 days after creation
  quizStartsAt: { type: Date },  // = lobbyEndsAt
  quizEndsAt: { type: Date },    // quizStartsAt + durationDays

  // State
  status: {
    type: String,
    enum: ['lobby', 'active', 'completed'],
    default: 'lobby',
  },

  // Question IDs used in this group (to prevent repeats)
  usedQuestionIds: [{ type: String }],

  // Max members (soft cap)
  maxMembers: { type: Number, default: 20 },

  // Invite code (6-char alphanumeric) — optional quick-join
  inviteCode: { type: String, unique: true, sparse: true },

}, { timestamps: true });

// Auto-calculate lobby/quiz dates on save if not set
groupSchema.pre('save', function (next) {
  if (this.isNew && !this.lobbyEndsAt) {
    const lobby = new Date(this.createdAt || Date.now());
    lobby.setDate(lobby.getDate() + 3);
    lobby.setHours(0, 0, 0, 0); // midnight IST-ish
    this.lobbyEndsAt  = lobby;
    this.quizStartsAt = lobby;
    const end = new Date(lobby);
    end.setDate(end.getDate() + this.durationDays);
    this.quizEndsAt = end;
  }
  next();
});

module.exports = mongoose.model('Group', groupSchema);
