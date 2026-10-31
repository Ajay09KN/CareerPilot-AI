import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const make = ({ windowMs, limit, message, code, keyGenerator, skipSuccessfulRequests = false }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.isTest,
    skipSuccessfulRequests,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: (_req, res) => {
      res.status(429).json({ error: { code, message, retryable: true } });
    },
  });

const userOrIp = (req) => (req.userId ? `u:${req.userId}` : `ip:${req.ip}`);

export const globalLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  code: 'RATE_LIMITED',
  message: 'Too many requests. Please slow down and try again in a few minutes.',
});

export const authLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  code: 'AUTH_RATE_LIMITED',
  message: 'Too many attempts. Please wait 15 minutes before trying again.',
  skipSuccessfulRequests: true,
});

export const passwordResetLimiter = make({
  windowMs: 60 * 60 * 1000,
  limit: 6,
  code: 'AUTH_RATE_LIMITED',
  message: 'Too many password reset requests. Please try again later.',
});

/** AI endpoints are expensive: limit per authenticated user. */
export const aiLimiter = make({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  code: 'AI_RATE_LIMITED',
  message: 'You are sending AI requests very quickly. Please wait a few minutes and try again.',
  keyGenerator: userOrIp,
});

export const uploadLimiter = make({
  windowMs: 10 * 60 * 1000,
  limit: 12,
  code: 'RATE_LIMITED',
  message: 'Too many uploads. Please try again in a few minutes.',
  keyGenerator: userOrIp,
});
