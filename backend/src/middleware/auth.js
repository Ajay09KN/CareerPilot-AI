import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const COOKIE_NAME = 'cp_token';

function durationToMs(value) {
  const m = String(value).match(/^(\d+)\s*([smhd])?$/i);
  if (!m) return 7 * 24 * 3600 * 1000;
  const n = Number(m[1]);
  const unit = (m[2] || 's').toLowerCase();
  return n * { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit];
}

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), tv: user.tokenVersion ?? 0 }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
}

const cookieBase = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/',
});

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, { ...cookieBase(), maxAge: durationToMs(env.jwtExpiresIn) });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieBase());
}

/** Authenticates the request from the HTTP-only cookie and attaches `req.user` / `req.userId`. */
export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw unauthorized('Please log in to continue.', 'NO_TOKEN');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    clearAuthCookie(res);
    if (err?.name === 'TokenExpiredError') {
      throw unauthorized('Your session has expired. Please log in again.', 'TOKEN_EXPIRED');
    }
    throw unauthorized('Invalid session. Please log in again.', 'TOKEN_INVALID');
  }

  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || (user.tokenVersion ?? 0) !== payload.tv) {
    clearAuthCookie(res);
    throw unauthorized('Your session is no longer valid. Please log in again.', 'TOKEN_REVOKED');
  }
  req.user = user;
  req.userId = user._id;
  next();
});
