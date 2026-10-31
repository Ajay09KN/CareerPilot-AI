import { z } from 'zod';

export const objectId = (label = 'id') =>
  z.string({ required_error: `${label} is required` }).regex(/^[a-f\d]{24}$/i, `Invalid ${label}`);

export const idParams = z.object({ id: objectId('id') });

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

/** Plain text field: trimmed, length-limited, control characters removed. */
export const plain = (max, min = 0) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim())
    .pipe(z.string().min(min, min ? `Must be at least ${min} character${min > 1 ? 's' : ''}` : undefined).max(max, `Must be at most ${max} characters`));

export const httpUrl = z
  .string()
  .trim()
  .max(300)
  .refine((u) => {
    try {
      const p = new URL(u);
      return p.protocol === 'http:' || p.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be a valid http(s) URL');
