import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/skillController.js';

const r = Router();
r.use(requireAuth);
r.get('/gap', validate({ query: c.gapQuery }), c.getGap);
r.post('/gap/plan', aiLimiter, validate({ body: c.planSchema }), c.createPlan);
r.get('/gap/reports', validate({ query: c.reportsQuery }), c.listReports);
r.get('/gap/reports/:id', validate({ params: idParams }), c.getReport);
r.delete('/gap/reports/:id', validate({ params: idParams }), c.deleteReport);
export default r;
