const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title:       { type: String, required: true },
  message:     { type: String, required: true },
  type: {
    type: String,
    enum: [
      'ticket_submitted', 'ticket_updated', 'ticket_resolved',
      'ticket_replied', 'ticket_reopened', 'admin_new_ticket',
      'admin_user_reply', 'admin_reopen_request',
    ],
    required: true,
  },
  ticketId:    { type: String, default: null },
  isRead:      { type: Boolean, default: false, index: true },
}, { timestamps: true });

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, isRead: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
