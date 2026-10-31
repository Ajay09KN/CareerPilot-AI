import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;
function getTransporter() {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

/**
 * Sends the password-reset email.
 * Without SMTP configured nothing is sent. In development only, the link is printed to the server
 * console so the flow can be tested locally; in production/test it is never logged.
 */
export async function sendPasswordResetEmail(to, resetUrl) {
  const t = getTransporter();
  if (!t) {
    if (!env.isProd && !env.isTest) {
      console.info(`[mail] SMTP not configured. DEV ONLY - password reset link for ${to}:\n       ${resetUrl}`);
    } else if (env.isProd) {
      console.warn('[mail] SMTP is not configured; password reset email was not sent.');
    }
    return { sent: false };
  }
  await t.sendMail({
    from: env.smtp.from,
    to,
    subject: 'Reset your CareerPilot AI password',
    text: `We received a request to reset your CareerPilot AI password.\n\nUse this link within 30 minutes:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>We received a request to reset your CareerPilot AI password.</p><p><a href="${resetUrl}">Reset your password</a> (valid for 30 minutes).</p><p>If you did not request this, you can ignore this email.</p>`,
  });
  return { sent: true };
}
