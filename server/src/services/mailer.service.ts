import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export async function sendPasswordResetEmail(to: string, fullName: string, resetUrl: string): Promise<void> {
  const smtp = getTransporter();

  if (!smtp) {
    if (env.isProduction) {
      // Never write a live reset link into production logs: anyone with log access could take over the account.
      console.warn('[EduMind Mail] SMTP is not configured — password reset email NOT sent. Set SMTP_* to enable it.');
      return;
    }
    // Development: surface the link in the server log so the flow is usable without a mail server.
    console.log(
      [
        '',
        '[EduMind Mail] SMTP is not configured — password reset email NOT sent.',
        `[EduMind Mail] Reset link for ${to} (valid ${env.passwordResetTtlMinutes} min):`,
        `[EduMind Mail] ${resetUrl}`,
        '',
      ].join('\n')
    );
    return;
  }

  const minutes = env.passwordResetTtlMinutes;
  const safeName = escapeHtml(fullName || 'there');
  await smtp.sendMail({
    from: env.smtp.from,
    to,
    subject: 'Reset your EduMind AI password',
    text: `Hi ${fullName || 'there'},\n\nUse this link to choose a new password (valid for ${minutes} minutes):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f1f3d">
      <h2 style="color:#0d9488;margin:0 0 12px">EduMind AI</h2>
      <p>Hi ${safeName},</p>
      <p>Use the button below to choose a new password. The link is valid for ${minutes} minutes.</p>
      <p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#0d9488;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Reset password</a></p>
      <p style="font-size:12px;color:#64748b">If you didn't request this, you can safely ignore this email.</p>
    </div>`,
  });
}
