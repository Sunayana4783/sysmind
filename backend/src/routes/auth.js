const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Invitation = require('../models/Invitation');
const { protect, requireAdmin } = require('../middleware/auth');
const { sendOTPEmail, sendPasswordResetEmail, sendInvitationEmail } = require('../services/email');

const router = express.Router();

const generateToken = (userId, role) =>
  jwt.sign({ id: userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/signup
// Creates unverified account and sends OTP email
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/signup',
  [
    body('username').trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3–30 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username, email, password } = req.body;

    try {
      const existing = await User.findOne({ email });
      if (existing) {
        if (!existing.isVerified) {
          // Already registered but not verified — resend OTP
          const otp = existing.generateOTP();
          await existing.save();
          try { await sendOTPEmail({ to: email, username: existing.username, otp }); } catch (_) {}
          return res.status(200).json({
            message: 'Account exists but is not verified. A new OTP has been sent.',
            email,
          });
        }
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }

      const user = await User.create({ username, email, password });
      const otp = user.generateOTP();
      await user.save();

      // Fire and forget — don't block response
      sendOTPEmail({ to: email, username, otp }).then(() => {
        console.log('OTP email sent successfully to:', email);
      }).catch(e =>
        console.error('Email send FAILED:', e.message, e.code, e.response)
      );

      res.status(201).json({
        message: 'Account created! Enter the 6-digit OTP sent to your email.',
        email,
      });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
      console.error('Signup error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/verify-otp
// Verifies the 6-digit OTP
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/verify-otp',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { email, otp } = req.body;

    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ message: 'No account found with this email.' });
      if (user.isVerified) return res.status(400).json({ message: 'Email is already verified.' });

      const result = user.verifyOTP(otp);

      if (!result.valid) {
        await user.save(); // persist incremented otpAttempts
        const messages = {
          expired: 'OTP has expired. Please request a new one.',
          max_attempts: 'Too many incorrect attempts. Please request a new OTP.',
          wrong_otp: `Incorrect OTP. ${result.attemptsLeft} attempt${result.attemptsLeft !== 1 ? 's' : ''} remaining.`,
          no_otp: 'No OTP found. Please request a new one.',
        };
        return res.status(400).json({ message: messages[result.reason] || 'Invalid OTP.', reason: result.reason });
      }

      // Success — activate account
      user.isVerified = true;
      user.clearOTP();
      await user.save();

      res.json({ message: 'Email verified successfully! You can now log in.' });
    } catch (err) {
      console.error('OTP verify error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/resend-otp
// Generates and sends a fresh OTP
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/resend-otp',
  [body('email').isEmail().normalizeEmail().withMessage('Valid email required')],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { email } = req.body;
    try {
      const user = await User.findOne({ email });
      // Always return success to avoid exposing whether email is registered
      if (!user || user.isVerified) {
        return res.json({ message: 'If that email is registered and unverified, a new OTP has been sent.' });
      }

      const otp = user.generateOTP();
      await user.save();

      // Fire and forget — don't block response
      sendOTPEmail({ to: email, username: user.username, otp }).catch(e =>
        console.error('Resend email error:', e.message)
      );

      res.json({ message: 'New OTP sent. Please check your inbox.' });
    } catch (err) {
      console.error('Resend OTP error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { email, password } = req.body;
    try {
      const user = await User.findOne({ email }).select('+password');
      if (!user) return res.status(401).json({ message: 'Invalid email or password.' });

      const isMatch = await user.comparePassword(password);
      if (!isMatch) return res.status(401).json({ message: 'Invalid email or password.' });

      if (!user.isVerified) {
        return res.status(403).json({
          message: 'Please verify your email before logging in.',
          notVerified: true,
          email: user.email,
        });
      }

      // Block suspended accounts
      if (user.accountStatus === 'suspended') {
        return res.status(403).json({
          message: 'Your account has been suspended. Please contact support.',
          suspended: true,
        });
      }

      const token = generateToken(user._id, user.role);
      res.json({ message: 'Login successful.', token, user });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/auth/me  — protected
// ─────────────────────────────────────────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/forgot-password
// Sends a password-reset OTP to the given email
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/forgot-password',
  [body('email').isEmail().normalizeEmail().withMessage('Valid email required')],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { email } = req.body;
    try {
      const user = await User.findOne({ email });
      console.log(`[forgot-password] email=${email} found=${!!user} verified=${user?.isVerified}`);
      if (!user) {
        return res.json({ message: 'If that email is registered, a reset code has been sent.' });
      }
      // Generate OTP and send reset email regardless of verification status
      // After a successful reset, the account will be marked verified
      const otp = user.generateOTP();
      await user.save();

      try {
        await sendPasswordResetEmail({ to: email, username: user.username, otp });
        console.log('Password reset email sent to:', email);
      } catch (emailErr) {
        console.error('Password reset email FAILED:', emailErr.message, emailErr?.response?.data || '');
      }

      res.json({ message: 'If that email is registered, a reset code has been sent.' });
    } catch (err) {
      console.error('Forgot password error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/verify-reset-otp
// Verifies the OTP without changing the password yet
// Returns a short-lived resetToken the client uses in the next step
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/verify-reset-otp',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { email, otp } = req.body;
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ message: 'No account found with this email.' });

      const result = user.verifyOTP(otp);
      if (!result.valid) {
        await user.save();
        const messages = {
          expired:      'Reset code has expired. Please request a new one.',
          max_attempts: 'Too many incorrect attempts. Please request a new code.',
          wrong_otp:    `Incorrect code. ${result.attemptsLeft} attempt${result.attemptsLeft !== 1 ? 's' : ''} remaining.`,
          no_otp:       'No reset code found. Please request a new one.',
        };
        return res.status(400).json({ message: messages[result.reason] || 'Invalid code.', reason: result.reason });
      }

      // OTP is valid — issue a short-lived JWT reset token (5 min)
      // We do NOT clear the OTP yet, so it cannot be reused — we mark it used via a flag
      const resetToken = jwt.sign(
        { id: user._id, purpose: 'password_reset' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
      );

      // Clear OTP now to prevent replay
      user.clearOTP();
      await user.save();

      res.json({ message: 'Code verified. You can now set a new password.', resetToken });
    } catch (err) {
      console.error('Verify reset OTP error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/reset-password
// Sets a new password using the resetToken from verify-reset-otp
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/reset-password',
  [
    body('resetToken').notEmpty().withMessage('Reset token required'),
    body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { resetToken, newPassword } = req.body;
    try {
      // Verify the reset token
      let payload;
      try {
        payload = jwt.verify(resetToken, process.env.JWT_SECRET);
      } catch {
        return res.status(401).json({ message: 'Reset session expired. Please start over.' });
      }

      if (payload.purpose !== 'password_reset') {
        return res.status(401).json({ message: 'Invalid reset token.' });
      }

      const user = await User.findById(payload.id).select('+password');
      if (!user) return res.status(404).json({ message: 'User not found.' });

      // Set new password — pre-save hook will hash it
      // Also mark as verified in case the account was previously unverified
      user.password = newPassword;
      user.isVerified = true;
      user.clearOTP();
      await user.save();

      res.json({ message: 'Password reset successfully. You can now sign in.' });
    } catch (err) {
      console.error('Reset password error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/invite
// Admin creates a pre-registered user and sends a secure invitation link.
// The plain token goes in the URL; only its SHA-256 hash is stored.
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/invite',
  protect,
  requireAdmin,
  [
    body('username').trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3–30 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { username, email } = req.body;

    try {
      // Check for existing verified account
      const existing = await User.findOne({ email });
      if (existing && existing.isVerified) {
        return res.status(409).json({ message: 'An active account with this email already exists.' });
      }

      // Create (or reuse) the user record — unverified, no password yet
      let user = existing;
      if (!user) {
        // Temporary random password — user will set their own via the invite link
        const tempPassword = crypto.randomBytes(24).toString('hex');
        user = await User.create({
          username,
          email,
          password: tempPassword,
          isVerified: false,
          role: 'user',
          accountStatus: 'active',
        });
      }

      // Invalidate any previous pending invitation for this user
      await Invitation.deleteMany({ user: user._id, status: 'pending' });

      // Generate cryptographically secure random token (32 bytes = 64 hex chars)
      const plainToken = crypto.randomBytes(32).toString('hex');

      // Hash it — only the hash is stored
      const tokenHash = crypto.createHash('sha256').update(plainToken).digest('hex');

      // Store invitation record (72-hour expiry)
      const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
      await Invitation.create({
        user:      user._id,
        tokenHash,
        expiresAt,
        status:    'pending',
        invitedBy: req.user._id,
      });

      // Build invitation URL — plain token in query param, never the email
      const frontendUrl = process.env.FRONTEND_URL || 'https://sysmind.vercel.app';
      const inviteUrl   = `${frontendUrl}/accept-invite?token=${plainToken}`;

      // Send invitation email (fire-and-forget; don't block response)
      sendInvitationEmail({ to: email, username: user.username, inviteUrl }).catch(e =>
        console.error('[invite] email send failed:', e.message)
      );

      res.status(201).json({
        message: `Invitation sent to ${email}. Link expires in 72 hours.`,
        // Return inviteUrl in non-production for testing; omit in production
        ...(process.env.NODE_ENV !== 'production' && { inviteUrl }),
      });
    } catch (err) {
      console.error('[invite] error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/auth/invite/validate?token=...
// Validates the invitation token and returns the user's email for prefilling.
// Never exposes the token itself or the hashed token in the response.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/invite/validate', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).json({ message: 'Invitation token is required.' });

  try {
    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');

    const invitation = await Invitation.findOne({ tokenHash }).populate('user', 'email username isVerified');

    if (!invitation) {
      return res.status(404).json({ message: 'This invitation link is invalid.' });
    }
    if (invitation.status === 'accepted') {
      return res.status(410).json({ message: 'This invitation has already been used.' });
    }
    if (new Date() > invitation.expiresAt) {
      return res.status(410).json({ message: 'This invitation link has expired. Please ask for a new one.' });
    }
    if (!invitation.user) {
      return res.status(404).json({ message: 'Invitation user not found.' });
    }

    // Return only what the frontend needs — email for prefill, nothing sensitive
    res.json({
      email:    invitation.user.email,
      username: invitation.user.username,
      expiresAt:invitation.expiresAt,
    });
  } catch (err) {
    console.error('[invite/validate] error:', err);
    res.status(500).json({ message: 'Server error. Please try again.' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/invite/setup
// Accepts the invitation: sets password, activates account, returns JWT.
// Atomic — uses findOneAndUpdate to prevent double-acceptance race conditions.
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/invite/setup',
  [
    body('token').notEmpty().withMessage('Invitation token is required.'),
    body('password')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
      .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
      .matches(/[0-9]/).withMessage('Password must contain at least one number.'),
    body('confirmPassword').notEmpty().withMessage('Please confirm your password.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });

    const { token, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    try {
      const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');

      // Atomic claim — sets status to 'accepted' only if currently 'pending'
      // Prevents duplicate acceptance if two requests arrive simultaneously
      const invitation = await Invitation.findOneAndUpdate(
        {
          tokenHash,
          status:    'pending',
          expiresAt: { $gt: new Date() },
        },
        {
          $set: { status: 'accepted', acceptedAt: new Date() },
        },
        { new: true }
      ).populate('user');

      if (!invitation) {
        // Could be: not found, already accepted, or expired
        const check = await Invitation.findOne({ tokenHash });
        if (!check)                        return res.status(404).json({ message: 'This invitation link is invalid.' });
        if (check.status === 'accepted')   return res.status(410).json({ message: 'This invitation has already been used.' });
        if (new Date() > check.expiresAt)  return res.status(410).json({ message: 'This invitation link has expired.' });
        return res.status(400).json({ message: 'Unable to accept invitation. Please try again.' });
      }

      const user = await User.findById(invitation.user._id).select('+password');
      if (!user) return res.status(404).json({ message: 'User not found.' });

      // Set new password (pre-save hook in User model hashes it)
      user.password      = password;
      user.isVerified    = true;
      user.accountStatus = 'active';
      user.clearOTP();
      await user.save();

      // Issue JWT for automatic login — no manual sign-in required
      const jwtToken = generateToken(user._id, user.role);

      res.json({
        message: 'Account set up successfully. Welcome to SysMind!',
        token:   jwtToken,
        user:    { _id: user._id, username: user.username, email: user.email, role: user.role },
      });
    } catch (err) {
      console.error('[invite/setup] error:', err);
      res.status(500).json({ message: 'Server error. Please try again.' });
    }
  }
);

module.exports = router;
