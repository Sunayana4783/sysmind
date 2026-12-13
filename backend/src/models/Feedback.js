const mongoose = require('mongoose');

const statusHistorySchema = new mongoose.Schema({
  fromStatus:  String,
  toStatus:    String,
  changedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  note:        { type: String, default: '' },
  changedAt:   { type: Date, default: Date.now },
}, { _id: false });

const feedbackSchema = new mongoose.Schema({
  ticketId:   { type: String, unique: true, index: true },   // e.g. TKT-20241120-0001
  userId:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title:      { type: String, required: true, trim: true, maxlength: 200 },
  description:{ type: String, required: true, trim: true, maxlength: 5000 },
  category: {
    type: String,
    enum: ['bug', 'technical', 'feature', 'general', 'content', 'other'],
    required: true,
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  status: {
    type: String,
    enum: ['submitted', 'under_review', 'in_progress', 'resolved', 'not_solved', 'reopened'],
    default: 'submitted',
    index: true,
  },
  // Base64 or Cloudinary URL for small screenshot attachments
  attachment: { type: String, default: null },

  // Admin-facing resolution note
  resolutionNote: { type: String, default: '' },

  // Full status history
  statusHistory: [statusHistorySchema],

  resolvedAt: { type: Date, default: null },
}, { timestamps: true });

// Auto-generate ticketId before saving
feedbackSchema.pre('save', async function () {
  if (this.isNew) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const count = await this.constructor.countDocuments();
    this.ticketId = `TKT-${date}-${String(count + 1).padStart(4, '0')}`;
  }
});

feedbackSchema.index({ createdAt: -1 });
feedbackSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
