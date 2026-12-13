const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized. No token provided.' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Not authorized. User not found.' });
    }
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Not authorized. Invalid token.' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Not authorized. Token has expired.' });
    }
    return res.status(500).json({ message: 'Server error during authentication.' });
  }
};

// ── Admin-only middleware ──────────────────────────────────────────────────────
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin only.' });
  }
  next();
};

// ── Block suspended accounts from protected routes ────────────────────────────
const requireActive = (req, res, next) => {
  if (!req.user || req.user.accountStatus === 'suspended') {
    return res.status(403).json({
      message: 'Your account has been suspended. Please contact support.',
      suspended: true,
    });
  }
  next();
};

module.exports = { protect, requireAdmin, requireActive };
