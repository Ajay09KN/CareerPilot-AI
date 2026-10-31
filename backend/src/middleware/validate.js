import { AppError } from '../utils/AppError.js';

/**
 * validate({ body, query, params }) -> express middleware.
 * Parsed (and stripped / coerced) values replace the originals, so handlers only see validated data.
 */
export const validate = (schemas) => (req, _res, next) => {
  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.slice(0, 10).map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      const first = details[0];
      const message = first?.field ? `${first.field}: ${first.message}` : first?.message || 'Invalid request.';
      return next(new AppError(message, 400, 'VALIDATION_ERROR', details));
    }
    req[part] = result.data;
  }
  return next();
};
