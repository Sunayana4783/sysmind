/**
 * Group Quiz Routes
 * Base: /api/groups
 *
 * POST   /                        – create group
 * GET    /                        – list my groups (accepted + created)
 * GET    /invites                 – pending invites for me
 * GET    /:id                     – get group detail
 * DELETE /:id                     – delete group (creator only, lobby only)
 *
 * Invite
 * POST   /:id/invite              – invite a user by username (creator only)
 * POST   /:id/invite/respond      – accept or decline an invite
 * GET    /:id/members             – list accepted members (usernames only)
 *
 * Username search (for invite)
 * GET    /users/search?q=         – search users by exact/partial username
 *
 * Daily quiz
 * GET    /:id/quiz/today          – get today's questions (shuffled for caller)
 * POST   /:id/quiz/submit         – submit answers for today
 *
 * Leaderboard
 * GET    /:id/leaderboard         – cumulative scores for the group
 */

const express  = require('express');
const router   = express.Router();
const mongoose = require('mongoose');
const crypto   = require('crypto');
const { protect } = require('../middleware/auth');

const Group        = require('../models/Group');
const GroupMember  = require('../models/GroupMember');
const GroupDailyQuiz = require('../models/GroupDailyQuiz');
const GroupScore   = require('../models/GroupScore');
const User         = require('../models/User');

const QUESTION_BANK = require('../data/groupQuestionBank');

// ── Helpers ───────────────────────────────────────────────────────────────────

function generateInviteCode () {
  return crypto.randomBytes(3).toString('hex').toUpperCase(); // e.g. A3F8C2
}

/** Shuffle array in place (Fisher-Yates) */
function shuffle (arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Pre-generate all quiz days for a group from the question bank.
 * Called when the group transitions from lobby → active.
 */
async function generateAllDays (group) {
  const { topics, difficulty, durationDays, questionsPerDay, _id } = group;

  // Filter bank by topics
  let pool = QUESTION_BANK.filter(q => topics.includes(q.topic));

  // Filter by difficulty (if not mixed)
  if (difficulty !== 'mixed') {
    pool = pool.filter(q => q.difficulty === difficulty);
  }

  // Remove already used (shouldn't be any on first gen, but safety)
  const used = new Set(group.usedQuestionIds || []);
  pool = pool.filter(q => !used.has(q.id));

  // Need durationDays × questionsPerDay unique questions
  const needed = durationDays * questionsPerDay;
  if (pool.length < needed) {
    // Fallback: allow repeats by cycling pool
    while (pool.length < needed) pool = [...pool, ...pool];
  }

  const selected = shuffle(pool).slice(0, needed);

  // Record used IDs
  group.usedQuestionIds = [...used, ...selected.map(q => q.id)];

  // Create GroupDailyQuiz docs
  const quizStart = new Date(group.quizStartsAt);
  const toCreate  = [];

  for (let day = 1; day <= durationDays; day++) {
    const dayDate = new Date(quizStart);
    dayDate.setDate(quizStart.getDate() + (day - 1));
    dayDate.setHours(0, 0, 0, 0);

    const windowClose = new Date(dayDate);
    windowClose.setHours(23, 59, 59, 999); // closes end of day

    const qs = selected.slice((day - 1) * questionsPerDay, day * questionsPerDay);

    toCreate.push({
      group: _id,
      day,
      date:  dayDate,
      questions: qs.map(q => ({
        id:            q.id,
        topic:         q.topic,
        difficulty:    q.difficulty,
        question_text: q.question_text,
        options:       q.options,
        correct_answer:q.correct_answer,
        explanation:   q.explanation,
      })),
      windowClosesAt: windowClose,
    });
  }

  await GroupDailyQuiz.insertMany(toCreate);
  await group.save();
}

/** Determine today's day number within a group (1-indexed). Returns null if not active. */
function todayDayNumber (group) {
  const now   = Date.now();
  const start = new Date(group.quizStartsAt).getTime();
  const end   = new Date(group.quizEndsAt).getTime();
  if (now < start || now > end) return null;
  const dayNum = Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1;
  return Math.min(dayNum, group.durationDays);
}

/** Transition group status based on current time */
async function syncGroupStatus (group) {
  const now = Date.now();
  if (group.status === 'lobby' && group.quizStartsAt && now >= new Date(group.quizStartsAt).getTime()) {
    group.status = 'active';
    // Generate quiz days if not already generated
    const existing = await GroupDailyQuiz.countDocuments({ group: group._id });
    if (existing === 0) await generateAllDays(group);
    else await group.save();
  } else if (group.status === 'active' && group.quizEndsAt && now > new Date(group.quizEndsAt).getTime()) {
    group.status = 'completed';
    await group.save();
  }
}

// ── All routes require auth ────────────────────────────────────────────────────
router.use(protect);

// ── Username search (for invite) ──────────────────────────────────────────────
router.get('/users/search', async (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.status(400).json({ message: 'Query must be at least 2 characters' });

  const users = await User.find({
    username: { $regex: `^${q}`, $options: 'i' },
    _id: { $ne: req.user._id }, // exclude self
  }).select('username _id').limit(10);

  res.json({ users: users.map(u => ({ id: u._id, username: u.username })) });
});

// ── Create group ──────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { name, description, topics, difficulty, durationDays } = req.body;

  if (!name || !topics || !topics.length) {
    return res.status(400).json({ message: 'Name and at least one topic are required' });
  }
  if (durationDays > 7) {
    return res.status(400).json({ message: 'Maximum duration is 7 days' });
  }

  // Generate unique invite code
  let inviteCode, tries = 0;
  do {
    inviteCode = generateInviteCode();
    tries++;
  } while (tries < 10 && await Group.exists({ inviteCode }));

  const group = await Group.create({
    name, description, topics,
    difficulty: difficulty || 'mixed',
    durationDays: Math.min(durationDays || 7, 7),
    questionsPerDay: 5,
    createdBy: req.user._id,
    inviteCode,
  });

  // Add creator as accepted member with creator role
  await GroupMember.create({
    group: group._id,
    user:  req.user._id,
    role:  'creator',
    status:'accepted',
    joinedAt: new Date(),
  });

  res.status(201).json({ group });
});

// ── List my groups ─────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  const memberships = await GroupMember.find({
    user: req.user._id,
    status: 'accepted',
  }).select('group').lean();

  const groupIds = memberships.map(m => m.group);
  const groups   = await Group.find({ _id: { $in: groupIds } })
    .sort({ createdAt: -1 })
    .lean();

  // Sync statuses
  for (const g of groups) {
    const doc = await Group.findById(g._id);
    if (doc) await syncGroupStatus(doc);
  }

  // Re-fetch after sync
  const fresh = await Group.find({ _id: { $in: groupIds } }).sort({ createdAt: -1 }).lean();
  res.json({ groups: fresh });
});

// ── List pending invites ───────────────────────────────────────────────────────
router.get('/invites', async (req, res) => {
  const pending = await GroupMember.find({
    user:   req.user._id,
    status: 'pending',
  }).populate('group', 'name topics difficulty durationDays status createdBy').lean();

  // Enrich with creator username
  const result = await Promise.all(pending.map(async (m) => {
    const creator = await User.findById(m.group.createdBy).select('username').lean();
    return { ...m, creatorUsername: creator?.username };
  }));

  res.json({ invites: result });
});

// ── Get group detail ──────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });

  // Must be a member
  const membership = await GroupMember.findOne({
    group: group._id, user: req.user._id, status: 'accepted',
  });
  if (!membership) return res.status(403).json({ message: 'Not a member of this group' });

  await syncGroupStatus(group);

  const memberCount = await GroupMember.countDocuments({ group: group._id, status: 'accepted' });
  res.json({ group, memberCount, myRole: membership.role });
});

// ── Delete group (creator, lobby only) ────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });
  if (String(group.createdBy) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Only the creator can delete the group' });
  }
  if (group.status !== 'lobby') {
    return res.status(400).json({ message: 'Cannot delete an active or completed group' });
  }

  await Promise.all([
    Group.deleteOne({ _id: group._id }),
    GroupMember.deleteMany({ group: group._id }),
    GroupDailyQuiz.deleteMany({ group: group._id }),
    GroupScore.deleteMany({ group: group._id }),
  ]);

  res.json({ message: 'Group deleted' });
});

// ── List members (usernames only — no emails) ─────────────────────────────────
router.get('/:id/members', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });

  const myMembership = await GroupMember.findOne({
    group: group._id, user: req.user._id, status: 'accepted',
  });
  if (!myMembership) return res.status(403).json({ message: 'Not a member' });

  const members = await GroupMember.find({ group: group._id, status: 'accepted' })
    .populate('user', 'username') // username only — no email
    .lean();

  res.json({
    members: members.map(m => ({
      userId:   m.user._id,
      username: m.user.username,
      role:     m.role,
      joinedAt: m.joinedAt,
    })),
  });
});

// ── Invite a user (creator only) ──────────────────────────────────────────────
router.post('/:id/invite', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });
  if (String(group.createdBy) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Only the creator can invite' });
  }
  if (group.status === 'completed') {
    return res.status(400).json({ message: 'Group is already completed' });
  }

  const { username } = req.body;
  if (!username) return res.status(400).json({ message: 'Username required' });

  const target = await User.findOne({ username: { $regex: `^${username}$`, $options: 'i' } }).select('_id username');
  if (!target) return res.status(404).json({ message: `User '${username}' not found` });
  if (String(target._id) === String(req.user._id)) {
    return res.status(400).json({ message: 'You cannot invite yourself' });
  }

  // Check member cap
  const count = await GroupMember.countDocuments({ group: group._id, status: 'accepted' });
  if (count >= group.maxMembers) {
    return res.status(400).json({ message: `Group is full (max ${group.maxMembers} members)` });
  }

  // Upsert invite (re-invite if previously declined)
  const existing = await GroupMember.findOne({ group: group._id, user: target._id });
  if (existing) {
    if (existing.status === 'accepted') {
      return res.status(400).json({ message: `${target.username} is already a member` });
    }
    if (existing.status === 'pending') {
      return res.status(400).json({ message: `${target.username} already has a pending invite` });
    }
    existing.status = 'pending';
    await existing.save();
  } else {
    await GroupMember.create({ group: group._id, user: target._id, role: 'member', status: 'pending' });
  }

  res.json({ message: `Invite sent to ${target.username}` });
});

// ── Accept / Decline invite ───────────────────────────────────────────────────
router.post('/:id/invite/respond', async (req, res) => {
  const { action } = req.body; // 'accept' | 'decline'
  if (!['accept', 'decline'].includes(action)) {
    return res.status(400).json({ message: "action must be 'accept' or 'decline'" });
  }

  const membership = await GroupMember.findOne({
    group: req.params.id, user: req.user._id, status: 'pending',
  });
  if (!membership) return res.status(404).json({ message: 'No pending invite found' });

  if (action === 'accept') {
    membership.status   = 'accepted';
    membership.joinedAt = new Date();
  } else {
    membership.status = 'declined';
  }

  await membership.save();
  res.json({ message: action === 'accept' ? 'Joined group' : 'Invite declined' });
});

// ── Get today's quiz ──────────────────────────────────────────────────────────
router.get('/:id/quiz/today', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });

  const membership = await GroupMember.findOne({
    group: group._id, user: req.user._id, status: 'accepted',
  });
  if (!membership) return res.status(403).json({ message: 'Not a member' });

  await syncGroupStatus(group);

  if (group.status === 'lobby') {
    return res.status(400).json({
      message: 'Group is still in lobby. Quiz starts on ' + group.quizStartsAt.toDateString(),
    });
  }
  if (group.status === 'completed') {
    return res.status(400).json({ message: 'Group quiz has ended' });
  }

  const dayNum = todayDayNumber(group);
  if (!dayNum) return res.status(400).json({ message: 'Quiz is not active today' });

  const quiz = await GroupDailyQuiz.findOne({ group: group._id, day: dayNum });
  if (!quiz) return res.status(404).json({ message: 'Quiz not generated yet. Try again shortly.' });

  // Check if already submitted today
  const submitted = await GroupScore.findOne({ group: group._id, user: req.user._id, day: dayNum });

  // Shuffle question ORDER per member (same 5 questions, different order)
  const questions = shuffle(quiz.questions.map(q => ({
    id:            q.id,
    topic:         q.topic,
    difficulty:    q.difficulty,
    question_text: q.question_text,
    options:       shuffle(q.options), // also shuffle option order
  })));

  res.json({
    day:          dayNum,
    date:         quiz.date,
    windowClosesAt: quiz.windowClosesAt,
    questions,
    alreadySubmitted: !!submitted,
    score: submitted ? { correct: submitted.correct, total: submitted.total } : null,
  });
});

// ── Submit today's answers ────────────────────────────────────────────────────
router.post('/:id/quiz/submit', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });

  const membership = await GroupMember.findOne({
    group: group._id, user: req.user._id, status: 'accepted',
  });
  if (!membership) return res.status(403).json({ message: 'Not a member' });

  await syncGroupStatus(group);
  if (group.status !== 'active') {
    return res.status(400).json({ message: 'Quiz is not currently active' });
  }

  const dayNum = todayDayNumber(group);
  if (!dayNum) return res.status(400).json({ message: 'No active quiz today' });

  // Check window
  const quiz = await GroupDailyQuiz.findOne({ group: group._id, day: dayNum });
  if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
  if (Date.now() > new Date(quiz.windowClosesAt).getTime()) {
    return res.status(400).json({ message: 'Submission window has closed for today' });
  }

  // Prevent double submission
  const existing = await GroupScore.findOne({ group: group._id, user: req.user._id, day: dayNum });
  if (existing) return res.status(400).json({ message: 'Already submitted for today' });

  const { answers } = req.body; // { questionId: 'A' | 'B' | 'C' | 'D' }
  if (!answers || typeof answers !== 'object') {
    return res.status(400).json({ message: 'answers object required' });
  }

  // Score answers
  let correct = 0;
  for (const q of quiz.questions) {
    if (answers[q.id] && answers[q.id].toUpperCase() === q.correct_answer) {
      correct++;
    }
  }
  const total = quiz.questions.length;
  const score = Math.round((correct / total) * 100);

  await GroupScore.create({
    group:   group._id,
    user:    req.user._id,
    day:     dayNum,
    date:    quiz.date,
    answers: new Map(Object.entries(answers)),
    correct,
    total,
    score,
  });

  // Return correct answers for review
  const review = quiz.questions.map(q => ({
    id:             q.id,
    question_text:  q.question_text,
    your_answer:    answers[q.id] || null,
    correct_answer: q.correct_answer,
    is_correct:     answers[q.id]?.toUpperCase() === q.correct_answer,
    explanation:    q.explanation,
  }));

  res.json({ correct, total, score, review });
});

// ── Leaderboard ───────────────────────────────────────────────────────────────
router.get('/:id/leaderboard', async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });

  const membership = await GroupMember.findOne({
    group: group._id, user: req.user._id, status: 'accepted',
  });
  if (!membership) return res.status(403).json({ message: 'Not a member' });

  // Aggregate: sum correct answers per user
  const agg = await GroupScore.aggregate([
    { $match: { group: new mongoose.Types.ObjectId(group._id) } },
    {
      $group: {
        _id:          '$user',
        totalCorrect: { $sum: '$correct' },
        totalAnswered:{ $sum: '$total' },
        daysPlayed:   { $sum: 1 },
        dailyScores:  { $push: { day: '$day', correct: '$correct', score: '$score' } },
      },
    },
    { $sort: { totalCorrect: -1, daysPlayed: -1 } },
  ]);

  // Enrich with usernames (no emails)
  const enriched = await Promise.all(agg.map(async (entry, idx) => {
    const user = await User.findById(entry._id).select('username').lean();
    return {
      rank:          idx + 1,
      userId:        entry._id,
      username:      user?.username || 'Unknown',
      totalCorrect:  entry.totalCorrect,
      totalAnswered: entry.totalAnswered,
      daysPlayed:    entry.daysPlayed,
      dailyScores:   entry.dailyScores.sort((a, b) => a.day - b.day),
      isMe:          String(entry._id) === String(req.user._id),
    };
  }));

  res.json({
    groupName:   group.name,
    status:      group.status,
    durationDays:group.durationDays,
    leaderboard: enriched,
  });
});

module.exports = router;

// ── Internal activation endpoint (called by Python cron) ─────────────────────
// No user auth — secured by X-Internal-Key header
router.post('/:id/internal-activate', async (req, res) => {
  const internalKey = process.env.NODE_INTERNAL_KEY || '';
  if (internalKey && req.headers['x-internal-key'] !== internalKey) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const group = await Group.findById(req.params.id);
  if (!group) return res.status(404).json({ message: 'Group not found' });

  await syncGroupStatus(group);
  res.json({ message: 'Group status synced', status: group.status });
});

module.exports = router;
