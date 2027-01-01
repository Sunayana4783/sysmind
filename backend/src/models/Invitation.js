const mongoose = require('mongoose');

/**
 * Invitation — stores a hashed invitation token linked to a pre-registered user.
 *
 * Security model:
 *   - A cryptographically random token is generated and sent in the invitation URL.
 *   - Only the SHA-256 hash of the token is stored here — never the plain token.
 *   - On acceptance, the backend hashes the URL token and looks it up by hash.
 *   - Status transitions: pending → accepted (one-way, atomic via findOneAndUpdate).
 */
const invitationSchema = new mongoose.Schema({
  // The user this invitation is for (created by admin before invite is sent)
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref:  'User',
    required: true,
    index: true,
  },

  // SHA-256 hash of the random token sent in the URL — never the plain token
  tokenHash: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },

  // When this invitation expires
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // MongoDB TTL auto-deletes expired docs
  },

  // Invitation state
  status: {
    type: String,
    enum: ['pending', 'accepted'],
    default: 'pending',
  },

  // Who sent it (admin user id)
  invitedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },

  // When it was accepted
  acceptedAt: { type: Date, default: null },

}, { timestamps: true });

module.exports = mongoose.model('Invitation', invitationSchema);
