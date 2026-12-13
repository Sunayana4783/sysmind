/**
 * Session tracking — called by frontend on login, logout, and heartbeat.
 */
const express = require('express');
const UserSession = require('../models/UserSession');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ── POST /api/sessions/login — called right after a successful login ──────────
router.post('/login', protect, async (req, res) => {
  try {
    const session = await UserSession.create({ userId: req.user._id });
    res.json({ sessionId: session._id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /api/sessions/heartbeat — called every 5 min while user is active ───
router.post('/heartbeat', protect, async (req, res) => {
  try {
    const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
    const cutoff = new Date(Date.now() - SESSION_TIMEOUT_MS);

    // Update the most recent active session for this user
    const session = await UserSession.findOneAndUpdate(
      { userId: req.user._id, status: 'active', lastActivityAt: { $gte: cutoff } },
      { lastActivityAt: new Date() },
      { sort: { loginAt: -1 }, new: true }
    );

    if (!session) {
      // No recent active session — create a new one (user may have refreshed after timeout)
      const newSession = await UserSession.create({ userId: req.user._id });
      return res.json({ sessionId: newSession._id, renewed: true });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /api/sessions/logout — called on explicit logout ────────────────────
router.post('/logout', protect, async (req, res) => {
  try {
    const session = await UserSession.findOneAndUpdate(
      { userId: req.user._id, status: 'active' },
      {
        logoutAt: new Date(),
        status: 'ended',
        $set: { durationSeconds: null }, // computed below
      },
      { sort: { loginAt: -1 }, new: true }
    );

    if (session) {
      const dur = Math.round((session.logoutAt - session.loginAt) / 1000);
      session.durationSeconds = dur;
      await session.save();
    }

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
