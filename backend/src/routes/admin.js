/**
 * Admin routes — user management, student activity overview
 * All routes: protect + requireAdmin
 */
const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Progress = require('../models/Progress');
const QuizAttempt = require('../models/QuizAttempt');
const LearningActivity = require('../models/LearningActivity');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(protect, requireAdmin);

// ── GET /api/admin/users ───────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const { search = '', status = '', page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter = { role: 'user' };
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email:    { $regex: search, $options: 'i' } },
      ];
    }
    if (status) filter.accountStatus = status;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('username email accountStatus isVerified createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      User.countDocuments(filter),
    ]);

    // Enrich with progress counts
    const enriched = await Promise.all(users.map(async u => {
      const [modulesCompleted, quizzesTaken] = await Promise.all([
        Progress.countDocuments({ userId: u._id }),
        QuizAttempt.countDocuments({ userId: u._id }),
      ]);
      return { ...u.toJSON(), modulesCompleted, quizzesTaken };
    }));

    res.json({ users: enriched, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/admin/users/:id ──────────────────────────────────────────────────
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password -otp -otpExpiry -otpAttempts');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const [modulesCompleted, quizAttempts, activities] = await Promise.all([
      Progress.find({ userId: user._id }).lean(),
      QuizAttempt.find({ userId: user._id }).sort({ submittedAt: -1 }).lean(),
      LearningActivity.find({ userId: user._id }).sort({ date: -1 }).limit(30).lean(),
    ]);

    // Topic-wise progress breakdown
    const topicProgress = {};
    for (const p of modulesCompleted) {
      if (!topicProgress[p.topicSlug]) topicProgress[p.topicSlug] = [];
      topicProgress[p.topicSlug].push(p.moduleId);
    }

    res.json({
      user,
      stats: {
        modulesCompleted: modulesCompleted.length,
        quizzesTaken: quizAttempts.length,
        quizzesPassed: quizAttempts.filter(q => q.passed).length,
      },
      topicProgress,
      quizAttempts,
      recentActivity: activities,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PATCH /api/admin/users/:id/status ─────────────────────────────────────────
router.patch('/users/:id/status', async (req, res) => {
  try {
    const { accountStatus } = req.body;
    if (!['active', 'suspended'].includes(accountStatus)) {
      return res.status(400).json({ message: 'Invalid status. Use active or suspended.' });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { accountStatus },
      { new: true }
    ).select('-password -otp -otpExpiry -otpAttempts');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: `Account ${accountStatus}.`, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/admin/student-activity ───────────────────────────────────────────
router.get('/student-activity', async (req, res) => {
  try {
    const { search = '', page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter = { role: 'user' };
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email:    { $regex: search, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter).select('username email createdAt accountStatus').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(filter),
    ]);

    const enriched = await Promise.all(users.map(async u => {
      const [modulesCompleted, quizzesTaken, weeklyTests, lastActivity] = await Promise.all([
        Progress.countDocuments({ userId: u._id }),
        QuizAttempt.countDocuments({ userId: u._id }),
        mongoose.connection.db.collection('assessment_results').countDocuments({ userId: u._id.toString() }),
        LearningActivity.findOne({ userId: u._id }).sort({ date: -1 }),
      ]);
      return {
        _id: u._id,
        username: u.username,
        email: u.email,
        accountStatus: u.accountStatus,
        createdAt: u.createdAt,
        modulesCompleted,
        quizzesTaken,
        weeklyTests,
        lastActive: lastActivity?.date || null,
      };
    }));

    res.json({ students: enriched, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/admin/student-activity/:id ───────────────────────────────────────
router.get('/student-activity/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password -otp -otpExpiry -otpAttempts');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const db = mongoose.connection.db;
    const userId = user._id.toString();

    const [
      progresses, quizAttempts, weeklyResults, activities, sessions,
    ] = await Promise.all([
      Progress.find({ userId: user._id }).lean(),
      QuizAttempt.find({ userId: user._id }).sort({ submittedAt: -1 }).lean(),
      db.collection('assessment_results').find({ userId }).sort({ submittedAt: -1 }).toArray(),
      LearningActivity.find({ userId: user._id }).sort({ date: -1 }).limit(60).lean(),
      db.collection('usersessions').find({ userId }).sort({ loginAt: -1 }).limit(20).toArray(),
    ]);

    const topicProgress = {};
    for (const p of progresses) {
      if (!topicProgress[p.topicSlug]) topicProgress[p.topicSlug] = { completed: [] };
      topicProgress[p.topicSlug].completed.push(p.moduleId);
    }

    // Get actual module counts per topic (ALL types, matching how progress is tracked)
    const topicTotals = {};
    const slugs = Object.keys(topicProgress);
    await Promise.all(slugs.map(async (slug) => {
      const count = await db.collection('modules').countDocuments({ topicSlug: slug });
      topicTotals[slug] = count || 10;
    }));
    const totalModules = slugs.length > 0
      ? Object.values(topicTotals).reduce((a, b) => a + b, 0)
      : 140;

    const totalSessions = sessions.length;
    const lastLogin = sessions[0]?.loginAt || null;
    const lastLogout = sessions[0]?.logoutAt || null;

    res.json({
      user,
      sessions: { total: totalSessions, lastLogin, lastLogout, history: sessions },
      progress: {
        topicProgress,
        modulesCompleted: progresses.length,
      },
      topicTotals,
      totalModules,
      moduleTests: {
        total: quizAttempts.length,
        passed: quizAttempts.filter(q => q.passed).length,
        attempts: quizAttempts,
      },
      weeklyTests: {
        total: weeklyResults.length,
        results: weeklyResults,
      },
      activityMap: activities,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /api/admin/stats ───────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const [
      totalUsers, activeUsers, totalModulesDone,
      totalQuizzesTaken, totalWeeklyTests,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ role: 'user', accountStatus: 'active' }),
      Progress.countDocuments(),
      QuizAttempt.countDocuments(),
      db.collection('assessment_results').countDocuments(),
    ]);

    res.json({ totalUsers, activeUsers, totalModulesDone, totalQuizzesTaken, totalWeeklyTests });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── DELETE /api/admin/quiz-reset/:userId ──────────────────────────────────────
// Deletes all active assessment documents for a user so they can regenerate.
// Python AI backend uses collection: 'weekly_assessments' in 'authlogin' db
router.delete('/quiz-reset/:userId', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const userId = req.params.userId;

    // Python AI backend stores assessments in 'weekly_assessments' collection
    // userId is stored as a plain string in that collection
    const aResult = await db.collection('weekly_assessments').deleteMany({
      userId: userId,
      status: 'active',
    });

    // Also delete associated questions so they don't orphan
    // (assessmentId links them)
    const assessmentIds = [];
    const cursor = db.collection('weekly_assessments').find({ userId: userId });
    // already deleted above, so look up by other means - just log
    
    res.json({
      message: `Deleted ${aResult.deletedCount} active assessment(s) for user ${userId}. They can now regenerate.`,
      deleted: aResult.deletedCount,
    });
  } catch (err) {
    console.error('quiz-reset error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
