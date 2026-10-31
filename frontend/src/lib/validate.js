export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validatePassword(p) {
  if (!p) return 'Password is required';
  if (p.length < 8) return 'Use at least 8 characters';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Include at least one letter and one number';
  if (p.length > 128) return 'Password is too long';
  return '';
}

export function passwordStrength(p) {
  let score = 0;
  if (p.length >= 8) score += 1;
  if (p.length >= 12) score += 1;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1;
  if (/\d/.test(p)) score += 1;
  if (/[^A-Za-z0-9]/.test(p)) score += 1;
  return Math.min(4, score);
}

/** Maps API validation details ([{field,message}]) onto form field errors. */
export function fieldErrors(error) {
  const out = {};
  for (const d of error?.details || []) if (d.field && !out[d.field]) out[d.field] = d.message;
  return out;
}
