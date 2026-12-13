const mongoose = require('mongoose');

const ticketMessageSchema = new mongoose.Schema({
  ticketId:   { type: String, required: true, index: true },
  senderId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['user', 'admin'], required: true },
  message:    { type: String, required: true, trim: true, maxlength: 3000 },
  // 'public' = visible to both; 'internal' = admin-only note
  visibility: { type: String, enum: ['public', 'internal'], default: 'public' },
}, { timestamps: true });

ticketMessageSchema.index({ ticketId: 1, createdAt: 1 });

module.exports = mongoose.model('TicketMessage', ticketMessageSchema);
