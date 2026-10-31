import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User, UserPreferences, USER_OWNED_MODELS, ResourceBookmark } from '../models/index.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError, unauthorized, conflict } from '../utils/AppError.js';
import { sendPasswordResetEmail } from '../utils/mailer.js';
import { getPreferences } from '../services/notificationService.js';

const BCRYPT_ROUNDS = 12;
// Valid bcrypt hash of a random string: used to keep login timing similar when the email is unknown.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

export const passwordRule = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'Password must include at least one letter and one number');

const emailRule = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254);

export const registerSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(80),
  email: emailRule,
  password: passwordRule,
});

export const loginSchema = z.object({
  email: emailRule,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(128),
});

export const forgotSchema = z.object({ email: emailRule });

export const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordRule,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordRule,
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account').max(128),
  confirm: z.literal('DELETE', { errorMap: () => ({ message: 'Type DELETE to confirm' }) }),
});

async function authPayload(user) {
  const prefs = await getPreferences(user._id);
  return { user: user.toJSON(), preferences: prefs.toJSON() };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const exists = await User.exists({ email });
  if (exists) throw conflict('An account with this email already exists.', 'EMAIL_TAKEN');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err?.code === 11000) throw conflict('An account with this email already exists.', 'EMAIL_TAKEN');
    throw err;
  }
  await UserPreferences.create({ user: user._id }).catch(() => {});
  setAuthCookie(res, signToken(user));
  res.status(201).json(await authPayload(user));
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');

  user.lastLoginAt = new Date();
  await user.save();
  setAuthCookie(res, signToken(user));
  res.json(await authPayload(user));
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

export const me = asyncHandler(async (req, res) => {
  res.json(await authPayload(req.user));
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const base = env.clientUrls[0].replace(/\/+$/, '');
    try {
      await sendPasswordResetEmail(user.email, `${base}/reset-password?token=${token}`);
    } catch (err) {
      console.error('[mail] failed to send reset email:', err.message);
    }
  }
  // Same response whether or not the account exists (prevents account enumeration).
  res.json({ ok: true, message: 'If an account exists for that email, a reset link has been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    passwordResetTokenHash: hash,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordHash +tokenVersion +passwordResetTokenHash +passwordResetExpires');
  if (!user) throw new AppError('This reset link is invalid or has expired. Request a new one.', 400, 'RESET_TOKEN_INVALID');

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion || 0) + 1; // revoke all existing sessions
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  clearAuthCookie(res);
  res.json({ ok: true, message: 'Password updated. You can now log in.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.userId).select('+passwordHash +tokenVersion');
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw new AppError('Current password is incorrect.', 400, 'INVALID_CURRENT_PASSWORD');

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  // Keep this device logged in with a fresh token; all other sessions are revoked.
  setAuthCookie(res, signToken(user));
  res.json({ ok: true, message: 'Password changed. Other devices have been logged out.' });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const { password } = req.body;
  const user = await User.findById(req.userId).select('+passwordHash');
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new AppError('Password is incorrect.', 400, 'INVALID_CURRENT_PASSWORD');

  // Remove every per-user record (including stored resume text), then the user.
  await Promise.all(USER_OWNED_MODELS.map((M) => M.deleteMany({ user: user._id })));
  await ResourceBookmark.deleteMany({ user: user._id });
  await User.deleteOne({ _id: user._id });
  clearAuthCookie(res);
  res.json({ ok: true, message: 'Your account and all associated data have been deleted.' });
});
