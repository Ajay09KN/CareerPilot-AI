/** Operational error with an HTTP status and a stable machine-readable code. */
export class AppError extends Error {
  constructor(message, status = 400, code = 'BAD_REQUEST', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = true;
  }
}

export const badRequest = (msg, code = 'BAD_REQUEST', details) => new AppError(msg, 400, code, details);
export const unauthorized = (msg = 'Authentication required.', code = 'UNAUTHORIZED') =>
  new AppError(msg, 401, code);
export const forbidden = (msg = 'You do not have access to this resource.') =>
  new AppError(msg, 403, 'FORBIDDEN');
export const notFound = (msg = 'Resource not found.') => new AppError(msg, 404, 'NOT_FOUND');
export const conflict = (msg, code = 'CONFLICT') => new AppError(msg, 409, code);
