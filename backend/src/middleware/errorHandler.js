import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const apiNotFound = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`, 404, 'ROUTE_NOT_FOUND'));
};

/** Centralized error handler. Never leaks stack traces or internals to the client. */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong on our side. Please try again.';
  let details;
  let retryable;

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
    if (err.retryable !== undefined) retryable = err.retryable;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    const first = Object.values(err.errors)[0];
    message = first?.message || 'Validation failed.';
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    code = 'INVALID_ID';
    message = 'Invalid identifier supplied.';
  } else if (err?.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    message = 'That record already exists.';
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON.';
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large.';
  } else if (err?.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large (maximum 5 MB).' : 'The file upload failed.';
  } else if (err?.name === 'MongoServerSelectionError' || err?.name === 'MongoNetworkError') {
    status = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'The database is temporarily unavailable. Please try again shortly.';
    retryable = true;
  }

  if (status >= 500 && !env.isTest) {
    // Log only the message (and stack in development). Never log request bodies, tokens or resume text.
    console.error(`[error] ${req.method} ${req.path} -> ${status} ${code}: ${err?.message}`);
    if (!env.isProd && err?.stack) console.error(err.stack.split('\n').slice(1, 4).join('\n'));
  }

  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(retryable !== undefined ? { retryable } : {}),
    },
  });
};
