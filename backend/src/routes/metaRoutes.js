import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/profileController.js';
import { getAIStatus } from '../services/ai/index.js';

const r = Router();
// Role catalog is public (used by the landing page).
r.get('/roles', c.listRoles);
r.get('/roles/:id', validate({ params: z.object({ id: z.string().max(40) }) }), c.getRole);
r.get('/ai-status', requireAuth, (_req, res) => {
  const s = getAIStatus();
  res.json({ configured: s.configured, provider: s.provider, model: s.model });
});
export default r;
