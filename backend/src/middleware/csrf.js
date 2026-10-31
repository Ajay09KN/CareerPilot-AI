import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'CareerPilot';

/**
 * Defense in depth on top of SameSite cookies + strict CORS.
 * State-changing requests must carry a custom header. Browsers cannot attach custom headers to
 * cross-site form posts, and cross-origin XHR with custom headers triggers a CORS preflight
 * that only the allow-listed origins pass.
 */
export const requireCustomHeader = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.get(CSRF_HEADER) !== CSRF_VALUE) {
    return next(new AppError('Request rejected: missing required header.', 403, 'CSRF_REJECTED'));
  }
  return next();
};
