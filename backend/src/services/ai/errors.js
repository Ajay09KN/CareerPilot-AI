import { AppError } from '../../utils/AppError.js';

/**
 * Errors raised by the AI layer. They are surfaced to the client as-is (never replaced by fabricated
 * content) together with a `retryable` flag so the UI can offer a Retry button.
 */
export class AIError extends AppError {
  constructor(message, { status = 503, code = 'AI_UNAVAILABLE', retryable = true } = {}) {
    super(message, status, code, { retryable });
    this.name = 'AIError';
    this.retryable = retryable;
  }
}

export const aiNotConfigured = () =>
  new AIError(
    'The AI service is not configured on the server. Ask the administrator to set AI_API_KEY (see backend/.env.example).',
    { status: 503, code: 'AI_NOT_CONFIGURED', retryable: false }
  );

export const aiInvalidOutput = (msg = 'The AI returned a response in an unexpected format. Please try again.') =>
  new AIError(msg, { status: 502, code: 'AI_INVALID_OUTPUT', retryable: true });

/** Maps an upstream HTTP status to an AIError without leaking upstream details. */
export function aiErrorFromStatus(status) {
  if (status === 401 || status === 403) {
    return new AIError('The AI provider rejected the server credentials. Please contact the administrator.', {
      status: 503,
      code: 'AI_AUTH_FAILED',
      retryable: false,
    });
  }
  if (status === 429) {
    return new AIError('The AI service is receiving too many requests right now. Please wait a moment and retry.', {
      status: 429,
      code: 'AI_RATE_LIMITED',
      retryable: true,
    });
  }
  if (status === 400 || status === 404 || status === 413 || status === 422) {
    return new AIError('The AI provider could not process this request. Please try again or simplify your input.', {
      status: 502,
      code: 'AI_BAD_REQUEST',
      retryable: false,
    });
  }
  return new AIError('The AI service is temporarily unavailable. Please try again shortly.', {
    status: 503,
    code: 'AI_UNAVAILABLE',
    retryable: true,
  });
}
