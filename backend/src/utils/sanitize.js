/**
 * Removes keys that start with "$" or contain "." from plain objects (recursively).
 * Prevents NoSQL operator injection such as { "email": { "$gt": "" } }.
 */
export function stripMongoOperators(value, depth = 0) {
  if (depth > 12) return value;
  if (Array.isArray(value)) return value.map((v) => stripMongoOperators(v, depth + 1));
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor') continue;
      out[k] = stripMongoOperators(v, depth + 1);
    }
    return out;
  }
  return value;
}

export const mongoSanitize = (req, _res, next) => {
  if (req.body) req.body = stripMongoOperators(req.body);
  if (req.params) req.params = stripMongoOperators(req.params);
  if (req.query) {
    // Express 4 allows reassigning req.query.
    req.query = stripMongoOperators(req.query);
  }
  next();
};

/** Escapes a user-provided string for safe use inside a RegExp. */
export const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Trims, collapses whitespace and hard-limits length. */
export const cleanText = (s = '', max = 5000) =>
  String(s)
    .replace(/\u0000/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, max);
