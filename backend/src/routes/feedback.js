/**
 * User-facing feedback routes
 * POST   /api/feedback              — submit ticket
 * GET    /api/feedback/my           — my tickets
 * GET    /api/feedback/:ticketId    — single ticket
 * POST   /api/feedback/:ticketId/messages  — reply
 * POST   /api/feedback/:ticketId/reopen    — request reopen
 */
const express = require('express');
const Feedback = require('../models/Feedback');
const TicketMessage = require('../models/TicketMessage');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// helper — create notification
async function notify(recipientId, data) {
  try {
    await Notification.create({ recipientId, ...data });
  } catch (_) {}
}

// helper — find admins
async function getAdminIds() {
  const admins = await User.find({ role: 'admin' }).select('_id').lean();
  return admins.map(a => a._id);
}

// ── POST /api/feedback ─────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { title, description, category, priority, attachment } = req.body;
    if (!title || !description || !category) {
      return res.status(400).json({ message: 'title, description and category are required.' });
    }

    const fb = await Feedback.create({
      userId: req.user._id,
      title: title.trim(),
      description: description.trim(),
      category,
      priority: priority || 'medium',
      attachment: attachment || null,
      statusHistory: [{ fromStatus: null, toStatus: 'submitted', changedBy: req.user._id, note: 'Ticket created' }],
    });

    // Notify user
    await notify(req.user._id, {
      title: 'Ticket Submitted',
      message: `Your ticket "${fb.title}" has been submitted. Ticket ID: ${fb.ticketId}`,
      type: 'ticket_submitted',
      ticketId: fb.ticketId,
    });

    // Notify all admins
    const adminIds = await getAdminIds();
    await Promise.all(adminIds.map(aId => notify(aId, {
      title: 'New Support Ticket',
      message: `${req.user.username} submitted: "${fb.title}"`,
      type: 'admin_new_ticket',
      ticketId: fb.ticketId,
    })));

    res.status(201).json({ message: 'Ticket submitted.', ticket: fb });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/feedback/my ───────────────────────────────────────────────────────
router.get('/my', async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const filter = { userId: req.user._id };
    if (status) filter.status = status;

    const [tickets, total] = await Promise.all([
      Feedback.find(filter)
        .select('ticketId title category priority status createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit)),
      Feedback.countDocuments(filter),
    ]);

    res.json({ tickets, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/feedback/:ticketId ────────────────────────────────────────────────
router.get('/:ticketId', async (req, res) => {
  try {
    const fb = await Feedback.findOne({ ticketId: req.params.ticketId });
    if (!fb) return res.status(404).json({ message: 'Ticket not found.' });
    if (fb.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not your ticket.' });
    }

    // Only public messages visible to users
    const messages = await TicketMessage.find({
      ticketId: fb.ticketId,
      visibility: 'public',
    }).sort({ createdAt: 1 }).lean();

    res.json({ ticket: fb, messages });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /api/feedback/:ticketId/messages ─────────────────────────────────────
router.post('/:ticketId/messages', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ message: 'Message is required.' });

    const fb = await Feedback.findOne({ ticketId: req.params.ticketId });
    if (!fb) return res.status(404).json({ message: 'Ticket not found.' });
    if (fb.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not your ticket.' });
    }
    if (['resolved', 'not_solved'].includes(fb.status)) {
      return res.status(400).json({ message: 'Ticket is closed. Reopen to reply.' });
    }

    const msg = await TicketMessage.create({
      ticketId: fb.ticketId,
      senderId: req.user._id,
      senderRole: 'user',
      message: message.trim(),
      visibility: 'public',
    });

    // Notify admins
    const adminIds = await getAdminIds();
    await Promise.all(adminIds.map(aId => notify(aId, {
      title: 'User Replied',
      message: `${req.user.username} replied on ticket ${fb.ticketId}`,
      type: 'admin_user_reply',
      ticketId: fb.ticketId,
    })));

    res.status(201).json({ message: 'Reply sent.', msg });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /api/feedback/:ticketId/reopen ───────────────────────────────────────
router.post('/:ticketId/reopen', async (req, res) => {
  try {
    const { reason } = req.body;
    const fb = await Feedback.findOne({ ticketId: req.params.ticketId });
    if (!fb) return res.status(404).json({ message: 'Ticket not found.' });
    if (fb.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not your ticket.' });
    }
    if (!['resolved', 'not_solved'].includes(fb.status)) {
      return res.status(400).json({ message: 'Only resolved/not_solved tickets can be reopened.' });
    }

    const prevStatus = fb.status;
    fb.status = 'reopened';
    fb.statusHistory.push({ fromStatus: prevStatus, toStatus: 'reopened', changedBy: req.user._id, note: reason || 'User requested reopen' });
    await fb.save();

    // Add a system message
    await TicketMessage.create({
      ticketId: fb.ticketId, senderId: req.user._id, senderRole: 'user',
      message: `Reopen requested: ${reason || 'No reason provided'}`, visibility: 'public',
    });

    // Notify admins
    const adminIds = await getAdminIds();
    await Promise.all(adminIds.map(aId => notify(aId, {
      title: 'Reopen Request',
      message: `${req.user.username} wants to reopen ticket ${fb.ticketId}`,
      type: 'admin_reopen_request', ticketId: fb.ticketId,
    })));

    res.json({ message: 'Reopen request submitted.', ticket: fb });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
