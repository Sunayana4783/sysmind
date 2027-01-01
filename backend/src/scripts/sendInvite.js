/**
 * SysMind — Send Invite Email
 * Sends a styled access invite to a real email address using the same
 * Brevo API already used for OTP emails. Zero effect on app functionality.
 *
 * Run from backend/ folder:
 *   node src/scripts/sendInvite.js
 */

'use strict';

const { BrevoClient } = require('@getbrevo/brevo');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// ── Config — edit these before running ───────────────────────────────────────
const TO_EMAIL    = 'kvkakhil@gmail.com';
const TO_NAME     = 'Akhil';
const LOGIN_EMAIL = 'kvkakhil@gmail.com';
const TEMP_PASS   = 'SysMind@2026';
const LOGIN_URL   = 'https://sysmind.vercel.app/login';
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });

  await client.transactionalEmails.sendTransacEmail({
    subject: `You have been invited to SysMind`,
    sender: { name: 'SysMind', email: 'sunayanakatukam4@gmail.com' },
    to: [{ email: TO_EMAIL, name: TO_NAME }],
    textContent: `Hi ${TO_NAME},\n\nYou have been invited to SysMind.\n\nLogin URL: ${LOGIN_URL}\nEmail: ${LOGIN_EMAIL}\nPassword: ${TEMP_PASS}\n\nAfter logging in, use Forgot Password to set your own password.\n\nSysMind Team`,
    htmlContent: `
<div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:40px 20px;background:#FAF9FC;">

  <!-- Header -->
  <div style="background:#7C5CFC;border-radius:12px 12px 0 0;padding:24px;text-align:center;">
    <h1 style="color:#fff;margin:0;font-size:20px;">SysMind</h1>
    <p style="color:rgba(255,255,255,0.8);margin:6px 0 0;font-size:13px;">DESIGN · LEARN · BUILD</p>
  </div>

  <!-- Body -->
  <div style="background:#fff;border:1.5px solid #E5E0EF;border-top:none;border-radius:0 0 12px 12px;padding:32px 24px;">

    <h2 style="color:#24212B;margin:0 0 8px;font-size:18px;">You're invited!</h2>
    <p style="color:#716B7A;margin:0 0 24px;line-height:1.6;">
      Hi <strong>${TO_NAME}</strong>, you have been granted access to <strong>SysMind</strong> — 
      a system design learning platform covering HLD topics including caching, load balancing, 
      microservices, databases, distributed systems, and more.
    </p>

    <!-- Credentials box -->
    <div style="background:#EEE9FF;border:1.5px solid #C4B5FD;border-radius:12px;padding:20px 24px;margin-bottom:24px;">
      <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#7C5CFC;text-transform:uppercase;letter-spacing:0.08em;">Your Login Credentials</p>
      <table style="width:100%;border-collapse:collapse;margin-top:12px;">
        <tr>
          <td style="padding:6px 0;color:#716B7A;font-size:13px;width:40%;">Login URL</td>
          <td style="padding:6px 0;font-size:13px;">
            <a href="${LOGIN_URL}" style="color:#7C5CFC;font-weight:600;">${LOGIN_URL}</a>
          </td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#716B7A;font-size:13px;">Email</td>
          <td style="padding:6px 0;color:#24212B;font-size:13px;font-weight:600;">${LOGIN_EMAIL}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#716B7A;font-size:13px;">Temp Password</td>
          <td style="padding:6px 0;font-size:13px;">
            <span style="background:#fff;border:1.5px solid #7C5CFC;border-radius:6px;padding:4px 12px;font-weight:700;color:#7C5CFC;font-family:monospace;">${TEMP_PASS}</span>
          </td>
        </tr>
      </table>
    </div>

    <!-- Steps -->
    <p style="color:#24212B;font-weight:700;margin:0 0 12px;font-size:14px;">Getting started</p>
    <ol style="color:#716B7A;font-size:13px;line-height:1.9;margin:0 0 24px;padding-left:20px;">
      <li>Go to <a href="${LOGIN_URL}" style="color:#7C5CFC;">${LOGIN_URL}</a></li>
      <li>Sign in with the email and temporary password above</li>
      <li>Click <strong>Forgot Password</strong> to set your own password</li>
      <li>Start learning from <strong>Learning Paths</strong> — modules unlock as you progress</li>
      <li>Complete topics Mon–Fri to unlock the <strong>Weekly Quiz</strong> every Saturday</li>
    </ol>

    <!-- CTA button -->
    <div style="text-align:center;margin-bottom:24px;">
      <a href="${LOGIN_URL}" style="display:inline-block;background:#7C5CFC;color:#fff;text-decoration:none;padding:12px 32px;border-radius:8px;font-weight:700;font-size:14px;">
        Go to SysMind &rarr;
      </a>
    </div>

    <p style="color:#A89FC0;font-size:12px;margin:0;text-align:center;">
      Keep your credentials safe. For any issues contact sunayanakatukam4@gmail.com
    </p>
  </div>

  <!-- Footer -->
  <div style="text-align:center;padding:16px 0 0;">
    <p style="color:#A89FC0;font-size:11px;margin:0;">© 2026 SysMind</p>
  </div>

</div>`,
  });

  console.log(`Invite email sent to: ${TO_EMAIL}`);
}

main().catch(err => {
  console.error('Failed to send invite:', err.message || err);
  process.exit(1);
});
