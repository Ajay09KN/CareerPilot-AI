import 'dotenv/config';

const toBool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5000,
  // Set TRUST_PROXY=1 when running behind a reverse proxy / load balancer (needed for correct client IPs).
  trustProxy: process.env.TRUST_PROXY || '',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/careerpilot',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: toBool(process.env.COOKIE_SECURE, nodeEnv === 'production'),
  cookieSameSite: (process.env.COOKIE_SAMESITE || 'lax').toLowerCase(),
  ai: {
    provider: (process.env.AI_PROVIDER || 'anthropic').toLowerCase(),
    apiKey: process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY || '',
    model: process.env.AI_MODEL || 'claude-sonnet-5-5',
    baseUrl: process.env.AI_BASE_URL || '',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 180000,
    jsonMode: toBool(process.env.AI_JSON_MODE, true),
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'CareerPilot AI <no-reply@careerpilot.local>',
  },
};

/** Fail fast on configuration that would make the app insecure. */
export function assertEnv() {
  const problems = [];
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    problems.push('JWT_SECRET must be set and at least 32 characters long.');
  }
  if (env.jwtSecret.startsWith('replace-with')) {
    problems.push('JWT_SECRET still has the placeholder value from .env.example.');
  }
  if (env.cookieSameSite === 'none' && !env.cookieSecure) {
    problems.push('COOKIE_SAMESITE=none requires COOKIE_SECURE=true.');
  }
  if (problems.length) {
    throw new Error(`Invalid configuration:\n - ${problems.join('\n - ')}`);
  }
}
