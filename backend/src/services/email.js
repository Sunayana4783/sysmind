'use strict';
const { BrevoClient } = require('@getbrevo/brevo');

const SENDER = { name: 'SysMind', email: 'sunayanakatukam4@gmail.com' };

// ─────────────────────────────────────────────────────────────────────────────
// REUSABLE BASE TEMPLATE
// All platform emails use this single HTML shell.
// Only subject, greeting, bodyHtml, ctaText, ctaUrl, and closing change.
// ─────────────────────────────────────────────────────────────────────────────
function buildEmail({
  greeting      = 'Hi there,',
  bodyHtml      = '',
  ctaText       = null,   // null = no button
  ctaUrl        = null,
  closing       = 'Your learning journey starts here. Start exploring and enjoy learning with us!',
}) {
  const ctaBlock = ctaText && ctaUrl
    ? `<div style="text-align:center;margin:28px 0;">
         <a href="${ctaUrl}"
            style="display:inline-block;background:#7C5CFC;color:#ffffff;
                   text-decoration:none;padding:14px 36px;border-radius:8px;
                   font-family:'Segoe UI',sans-serif;font-size:15px;font-weight:700;
                   letter-spacing:0.3px;box-shadow:0 4px 14px rgba(124,92,252,0.35);">
           ${ctaText}
         </a>
       </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>SysMind</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:520px;background:#ffffff;border-radius:14px;
               overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- HEADER -->
          <tr>
            <td style="background:linear-gradient(135deg,#7C5CFC,#5b7fe9);
                       padding:28px 36px;text-align:center;">
              <div style="display:inline-flex;align-items:center;gap:10px;">
                <svg width="32" height="32" viewBox="0 0 16 20" fill="none"
                     xmlns="http://www.w3.org/2000/svg">
                  <path d="M8 0L0 10h6l-1 8 8-10H7L8 0z" fill="#ffffff"/>
                </svg>
                <span style="font-size:22px;font-weight:800;color:#ffffff;
                             letter-spacing:-0.5px;">SysMind</span>
              </div>
              <p style="margin:6px 0 0;font-size:11px;color:rgba(255,255,255,0.75);
                        letter-spacing:1.5px;text-transform:uppercase;">
                DESIGN · LEARN · BUILD
              </p>
            </td>
          </tr>

          <!-- BODY -->
          <tr>
            <td style="padding:36px 36px 28px;">
              <p style="margin:0 0 18px;font-size:15px;color:#374151;line-height:1.6;">
                ${greeting}
              </p>
              <div style="font-size:14px;color:#4b5563;line-height:1.75;">
                ${bodyHtml}
              </div>
              ${ctaBlock}
            </td>
          </tr>

          <!-- CLOSING -->
          <tr>
            <td style="padding:0 36px 32px;">
              <div style="border-top:1px solid #e5e7eb;padding-top:20px;">
                <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.6;
                           font-style:italic;">
                  ${closing}
                </p>
              </div>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="background:#f9fafb;border-top:1px solid #e5e7eb;
                       padding:16px 36px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#9ca3af;">
                © 2026 SysMind · MLRIT Student Project
              </p>
              <p style="margin:4px 0 0;font-size:11px;color:#9ca3af;">
                This is an automated email — please do not reply directly.
                For support contact
                <a href="mailto:sunayanakatukam4@gmail.com"
                   style="color:#7C5CFC;text-decoration:none;">
                  sunayanakatukam4@gmail.com
                </a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER — send via Brevo transactional API
// ─────────────────────────────────────────────────────────────────────────────
async function send({ to, toName, subject, greeting, bodyHtml, ctaText, ctaUrl, closing, textContent }) {
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });
  const htmlContent = buildEmail({ greeting, bodyHtml, ctaText, ctaUrl, closing });
  const toList = toName ? [{ email: to, name: toName }] : [{ email: to }];

  await client.transactionalEmails.sendTransacEmail({
    subject,
    sender: SENDER,
    to: toList,
    htmlContent,
    textContent: textContent || subject,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. OTP — Email Verification
// ─────────────────────────────────────────────────────────────────────────────
const sendOTPEmail = async ({ to, username, otp }) => {
  await send({
    to, toName: username,
    subject: `${otp} is your SysMind verification code`,
    greeting: `Hi <strong>${username}</strong>,`,
    bodyHtml: `
      <p>To complete your sign-up, enter the verification code below:</p>
      <div style="text-align:center;margin:24px 0;">
        <div style="display:inline-block;background:#EEE9FF;border:2px solid #7C5CFC;
                    border-radius:12px;padding:16px 40px;">
          <span style="font-size:34px;font-weight:800;color:#7C5CFC;
                       letter-spacing:0.18em;font-family:monospace;">${otp}</span>
        </div>
      </div>
      <p style="font-size:12px;color:#9ca3af;text-align:center;">
        Expires in <strong>10 minutes</strong>. Do not share this code.
      </p>`,
    closing: 'Your learning journey starts here. Start exploring and enjoy learning with us!',
    textContent: `Hi ${username}, your SysMind verification code is: ${otp}\n\nExpires in 10 minutes. Do not share this code.`,
  });
  console.log(`[email] OTP sent → ${to}`);
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. Password Reset OTP
// ─────────────────────────────────────────────────────────────────────────────
const sendPasswordResetEmail = async ({ to, username, otp }) => {
  await send({
    to, toName: username,
    subject: `${otp} is your SysMind password reset code`,
    greeting: `Hi <strong>${username}</strong>,`,
    bodyHtml: `
      <p>We received a request to reset your password. Use the code below:</p>
      <div style="text-align:center;margin:24px 0;">
        <div style="display:inline-block;background:#EEE9FF;border:2px solid #7C5CFC;
                    border-radius:12px;padding:16px 40px;">
          <span style="font-size:34px;font-weight:800;color:#7C5CFC;
                       letter-spacing:0.18em;font-family:monospace;">${otp}</span>
        </div>
      </div>
      <p style="font-size:12px;color:#9ca3af;text-align:center;">
        Expires in <strong>10 minutes</strong>.
        If you did not request a password reset, you can safely ignore this email.
      </p>`,
    closing: 'Your account security is our priority. Never share this code with anyone.',
    textContent: `Hi ${username}, your SysMind password reset code is: ${otp}\n\nExpires in 10 minutes. If you did not request this, ignore this email.`,
  });
  console.log(`[email] Password reset OTP sent → ${to}`);
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. Invitation Email  (secure link — no password in email)
// ─────────────────────────────────────────────────────────────────────────────
const sendInvitationEmail = async ({ to, username, inviteUrl }) => {
  await send({
    to, toName: username,
    subject: `You're invited to join SysMind — accept your invitation`,
    greeting: `Hi <strong>${username}</strong>,`,
    bodyHtml: `
      <p style="font-size:16px;font-weight:700;color:#1f2937;margin:0 0 12px;">
        Congratulations! You've been invited to join SysMind.
      </p>
      <p>
        We're excited to have you explore new technologies, expand your knowledge,
        and enjoy your learning journey with us.
      </p>
      <p>
        SysMind is a system design learning platform covering High Level Design (HLD)
        topics — from caching and load balancing to distributed systems and observability.
        Each module includes interactive diagrams, mini-quizzes, and a weekly AI-generated assessment.
      </p>
      <p style="font-size:12px;color:#6b7280;margin-top:16px;">
        Click the button below to set up your account. The link expires in <strong>72 hours</strong>.
      </p>`,
    ctaText: 'Accept Invitation',
    ctaUrl: inviteUrl,
    closing: 'Your learning journey starts here. Start exploring and enjoy learning with us!',
    textContent: `Hi ${username},\n\nYou've been invited to join SysMind — a system design learning platform.\n\nAccept your invitation: ${inviteUrl}\n\nThis link expires in 72 hours.`,
  });
  console.log(`[email] Invitation sent → ${to}`);
};

module.exports = { sendOTPEmail, sendPasswordResetEmail, sendInvitationEmail };
