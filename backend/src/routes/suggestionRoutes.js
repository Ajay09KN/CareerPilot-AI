import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/suggestionController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.listQuery }), c.list);
r.post('/generate', aiLimiter, validate({ body: c.generateSchema }), c.generate);
r.post('/:id/respond', validate({ params: idParams, body: c.respondSchema }), c.respond);
r.patch('/:id/checklist/:index', validate({ params: c.checklistParams, body: c.checklistBody }), c.toggleChecklist);
export default r;
