require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const connectDB = require('./src/config/db');

const authRoutes     = require('./src/routes/auth');
const learningRoutes = require('./src/routes/learning');
const quizRoutes     = require('./src/routes/quiz');
const activityRoutes = require('./src/routes/activity');
const adminRoutes    = require('./src/routes/admin');
const feedbackRoutes = require('./src/routes/feedback');
const adminFeedbackRoutes = require('./src/routes/adminFeedback');
const notificationRoutes  = require('./src/routes/notifications');
const sessionRoutes  = require('./src/routes/sessions');
const groupRoutes    = require('./src/routes/groups');

const app = express();
connectDB();

// ── Rate limiters ─────────────────────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  message: { message: 'Too many requests. Please wait 15 minutes.' },
  standardHeaders: true, legacyHeaders: false,
});
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, max: 150,
  message: { message: 'Too many requests. Please slow down.' },
  standardHeaders: true, legacyHeaders: false,
});

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (origin.startsWith('http://localhost')) return callback(null, true);
    if (origin.includes('sysmind') && origin.includes('vercel.app')) return callback(null, true);
    if (origin === process.env.CLIENT_URL) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth',          authLimiter, authRoutes);
app.use('/api/learning',      apiLimiter,  learningRoutes);
app.use('/api/quiz',          apiLimiter,  quizRoutes);
app.use('/api/activity',      apiLimiter,  activityRoutes);
app.use('/api/admin',         apiLimiter,  adminRoutes);
app.use('/api/admin/feedback',apiLimiter,  adminFeedbackRoutes);
app.use('/api/feedback',      apiLimiter,  feedbackRoutes);
app.use('/api/notifications', apiLimiter,  notificationRoutes);
app.use('/api/sessions',      sessionRoutes);
app.use('/api/groups',        apiLimiter,  groupRoutes);

// Support both GET and HEAD for UptimeRobot keep-alive monitoring
app.get('/api/health',  (req, res) => res.json({ status: 'ok' }));
app.head('/api/health', (req, res) => res.sendStatus(200));

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  // Self-ping every 10 minutes to keep Render free tier warm
  const SELF_URL = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
  setInterval(() => {
    fetch(`${SELF_URL}/api/health`)
      .then(() => console.log('[Keep-alive] ping OK'))
      .catch(() => {});
  }, 10 * 60 * 1000);
});
