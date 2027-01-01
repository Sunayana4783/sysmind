/**
 * One-time secure invitation script.
 * Generates a cryptographic token, hashes it, stores in MongoDB,
 * and sends the invitation email — same logic as POST /api/auth/invite.
 *
 * Run from backend/ folder:
 *   node src/scripts/sendSecureInvite.js
 */
'use strict';

const mongoose = require('mongoose');
const crypto   = require('crypto');
const path     = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// ── Config ────────────────────────────────────────────────────────────────────
const TO_EMAIL  = 'jupellisnehitha135@gmail.com';
const USERNAME  = 'Snehitha';
const FRONTEND  = process.env.FRONTEND_URL || 'https://sysmind.vercel.app';
// ─────────────────────────────────────────────────────────────────────────────

const { BrevoClient } = require('@getbrevo/brevo');

// Inline User schema (avoid importing full model with hooks)
const userSchema = new mongoose.Schema({
  username: String, email: { type: String, unique: true, lowercase: true },
  password: String, isVerified: Boolean, role: String,
  accountStatus: String, otp: String, otpExpiry: Date, otpAttempts: Number,
}, { timestamps: true });

// Invitation schema
const invitationSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  tokenHash: { type: String, unique: true },
  expiresAt: Date,
  status:    { type: String, default: 'pending' },
  invitedBy: mongoose.Schema.Types.ObjectId,
  acceptedAt:Date,
}, { timestamps: true });

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const User       = mongoose.model('User',       userSchema,       'users');
  const Invitation = mongoose.model('Invitation', invitationSchema, 'invitations');

  // Check for existing account
  let existing = await User.findOne({ email: TO_EMAIL });
  if (existing && existing.isVerified) {
    console.log('User already has an active verified account. Aborting.');
    await mongoose.disconnect(); return;
  }

  // Create user if not exists
  let user = existing;
  if (!user) {
    const tempPassword = crypto.randomBytes(24).toString('hex');
    user = await User.create({
      username: USERNAME, email: TO_EMAIL,
      password: tempPassword,
      isVerified: false, role: 'user', accountStatus: 'active',
    });
    console.log('Created user:', user._id);
  } else {
    console.log('Reusing existing unverified user:', user._id);
  }

  // Invalidate previous pending invitations
  const deleted = await Invitation.deleteMany({ user: user._id, status: 'pending' });
  if (deleted.deletedCount) console.log('Cleared', deleted.deletedCount, 'old invitation(s)');

  // Generate secure token
  const plainToken = crypto.randomBytes(32).toString('hex');
  const tokenHash  = crypto.createHash('sha256').update(plainToken).digest('hex');
  const expiresAt  = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

  await Invitation.create({ user: user._id, tokenHash, expiresAt, status: 'pending' });
  console.log('Invitation stored (hash only, never plain token)');

  // Build invite URL — plain token in query param
  const inviteUrl = `${FRONTEND}/accept-invite?token=${plainToken}`;
  console.log('Invite URL:', inviteUrl);

  // Send email via Brevo
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });

  await client.transactionalEmails.sendTransacEmail({
    subject: `Action required: Set up your SysMind account`,
    sender:  { name: 'SysMind', email: 'sunayanakatukam4@gmail.com' },
    to:      [{ email: TO_EMAIL, name: USERNAME }],
    htmlContent: buildEmailHtml({ username: USERNAME, inviteUrl, expiresAt }),
    textContent: `Hi ${USERNAME},\n\nYou've been invited to join SysMind.\n\nAccept your invitation: ${inviteUrl}\n\nThis link expires in 72 hours.`,
  });

  console.log(`\nInvitation email sent to: ${TO_EMAIL}`);
  console.log(`Expires: ${expiresAt.toLocaleString()}`);
  await mongoose.disconnect();
}

function buildEmailHtml({ username, inviteUrl, expiresAt }) {
  const expiryStr = expiresAt.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:520px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- HEADER -->
        <tr><td style="background:linear-gradient(135deg,#7C5CFC,#5b7fe9);padding:28px 36px;text-align:center;">
          <div>
            <svg width="28" height="28" viewBox="0 0 16 20" fill="none" style="vertical-align:middle;margin-right:8px;">
              <path d="M8 0L0 10h6l-1 8 8-10H7L8 0z" fill="#ffffff"/>
            </svg>
            <span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;vertical-align:middle;">SysMind</span>
          </div>
          <p style="margin:6px 0 0;font-size:11px;color:rgba(255,255,255,0.75);letter-spacing:1.5px;text-transform:uppercase;">
            DESIGN · LEARN · BUILD
          </p>
        </td></tr>

        <!-- BODY -->
        <tr><td style="padding:36px 36px 28px;">
          <p style="margin:0 0 18px;font-size:15px;color:#374151;line-height:1.6;">
            Hi <strong>${username}</strong>,
          </p>
          <div style="font-size:14px;color:#4b5563;line-height:1.75;">
            <p style="font-size:16px;font-weight:700;color:#1f2937;margin:0 0 12px;">
              Your SysMind account is ready.
            </p>
            <p>You have been granted access to SysMind. Click the button below
               to set up your password and activate your account.</p>
            <p style="font-size:12px;color:#6b7280;margin-top:16px;">
              This link expires on <strong>${expiryStr}</strong>.
              If you did not expect this, you can safely ignore this email.
            </p>
          </div>

          <!-- CTA -->
          <div style="text-align:center;margin:28px 0;">
            <a href="${inviteUrl}"
               style="display:inline-block;background:#7C5CFC;color:#ffffff;
                      text-decoration:none;padding:14px 36px;border-radius:8px;
                      font-size:15px;font-weight:700;letter-spacing:0.3px;
                      box-shadow:0 4px 14px rgba(124,92,252,0.35);">
              Set Up My Account
            </a>
          </div>
        </td></tr>

        <!-- CLOSING -->
        <tr><td style="padding:0 36px 32px;">
          <div style="border-top:1px solid #e5e7eb;padding-top:20px;">
            <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.6;font-style:italic;">
              Your learning journey starts here. Start exploring and enjoy learning with us!
            </p>
          </div>
        </td></tr>

        <!-- FOOTER -->
        <tr><td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 36px;text-align:center;">
          <p style="margin:0;font-size:11px;color:#9ca3af;">© 2026 SysMind</p>
          <p style="margin:4px 0 0;font-size:11px;color:#9ca3af;">
            This is an automated email — please do not reply directly.
            For support contact
            <a href="mailto:sunayanakatukam4@gmail.com" style="color:#7C5CFC;text-decoration:none;">
              sunayanakatukam4@gmail.com
            </a>
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

main().catch(err => { console.error('Fatal:', err.message); process.exit(1); });
