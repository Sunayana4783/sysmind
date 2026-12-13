/**
 * Admin Feedback Resolver routes
 * GET    /api/admin/feedback               — all tickets
 * GET    /api/admin/feedback/stats         — statistics
 * GET    /api/admin/feedback/:ticketId     — single ticket + all messages
 * PATCH  /api/admin/feedback/:ticketId/status   — update status
 * POST   /api/admin/feedback/:ticketId/comments — add comment/note
 */
const express = require('express');
const Feedback = require('../models/Feedback');
const TicketMessage = require('../models/TicketMessage');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(protect, requireAdmin);

async function notify(recipientId, data) {
  try { await Notification.create({ recipientId, ...data }); } catch (_) {}
}

// ── GET /api/admin/feedback ────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { search = '', category, priority, status, page = 1, limit = 20, sort = '-createdAt' } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (status)   filter.status   = status;

    // If searching, we need to look up userIds first
    if (search) {
      const matchingUsers = await User.find({
        $or: [
          { username: { $regex: search, $options: 'i' } },
          { email:    { $regex: search, $options: 'i' } },
        ],
      }).select('_id');
      const userIds = matchingUsers.map(u => u._id);
      filter.$or = [
        { userId: { $in: userIds } },
        { ticketId: { $regex: search, $options: 'i' } },
        { title:    { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [tickets, total] = await Promise.all([
      Feedback.find(filter)
        .populate('userId', 'username email')
        .sort(sort)
        .skip(skip)
        .limit(Number(limit)),
      Feedback.countDocuments(filter),
    ]);

    res.json({ tickets, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/admin/feedback/stats ─────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const stats = await Feedback.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const result = { submitted:0, under_review:0, in_progress:0, resolved:0, not_solved:0, reopened:0, total:0 };
    for (const s of stats) { result[s._id] = s.count; result.total += s.count; }
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/admin/feedback/:ticketId ─────────────────────────────────────────
router.get('/:ticketId', async (req, res) => {
  try {
    const fb = await Feedback.findOne({ ticketId: req.params.ticketId })
      .populate('userId', 'username email');
    if (!fb) return res.status(404).json({ message: 'Ticket not found.' });

    // Admin sees ALL messages including internal notes
    const messages = await TicketMessage.find({ ticketId: fb.ticketId })
      .populate('senderId', 'username role')
      .sort({ createdAt: 1 });

    res.json({ ticket: fb, messages });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PATCH /api/admin/feedback/:ticketId/status ────────────────────────────────
router.patch('/:ticketId/status', async (req, res) => {
  try {
    const { status, note = '' } = req.body;
    const validStatuses = ['submitted','under_review','in_progress','resolved','not_solved','reopened'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const fb = await Feedback.findOne({ ticketId: req.params.ticketId });
    if (!fb) return res.status(404).json({ message: 'Ticket not found.' });

    const prevStatus = fb.status;
    fb.status = status;
    if (status === 'resolved') fb.resolvedAt = new Date();
    if (note) fb.resolutionNote = note;
    fb.statusHistory.push({ fromStatus: prevStatus, toStatus: status, changedBy: req.user._id, note });
    await fb.save();

    // Notify the user
    const statusMessages = {
      under_review: 'Your ticket is now under review.',
      in_progress:  'Work has started on your ticket.',
      resolved:     `Your ticket has been resolved. ${note ? 'Note: ' + note : ''}`,
      not_solved:   `Your ticket was reviewed but could not be resolved. ${note ? 'Note: ' + note : ''}`,
      reopened:     'Your ticket has been reopened.',
    };
    if (statusMessages[status]) {
      await notify(fb.userId, {
        title: `Ticket ${fb.ticketId} Updated`,
        message: statusMessages[status],
        type: 'ticket_updated',
        ticketId: fb.ticketId,
      });
    }

    res.json({ message: 'Status updated.', ticket: fb });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /api/admin/feedback/:ticketId/comments ───────────────────────────────
router.post('/:ticketId/comments', async (req, res) => {
  try {
    const { message, visibility = 'public' } = req.body;
    if (!message?.trim()) return res.status(400).json({ message: 'Message is required.' });

    const fb = await Feedback.findOne({ ticketId: req.params.ticketId });
    if (!fb) return res.status(404).json({ message: 'Ticket not found.' });

    const msg = await TicketMessage.create({
      ticketId: fb.ticketId,
      senderId: req.user._id,
      senderRole: 'admin',
      message: message.trim(),
      visibility,
    });

    // Only notify user for public comments
    if (visibility === 'public') {
      await notify(fb.userId, {
        title: `Admin replied on ${fb.ticketId}`,
        message: message.trim().slice(0, 120),
        type: 'ticket_replied',
        ticketId: fb.ticketId,
      });
    }

    res.status(201).json({ message: 'Comment added.', msg });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
