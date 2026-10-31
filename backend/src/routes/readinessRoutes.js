import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/readinessController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.overviewQuery }), c.overview);
r.get('/sample-jobs', c.sampleJobs);
r.post('/jobs', aiLimiter, validate({ body: c.jobSchema }), c.analyseJob);
r.get('/jobs', validate({ query: c.listQuery }), c.list);
r.get('/jobs/:id', validate({ params: idParams }), c.get);
r.patch('/jobs/:id/checklist/:index', validate({ params: c.checklistParams, body: c.checklistBody }), c.toggleChecklist);
r.delete('/jobs/:id', validate({ params: idParams }), c.remove);
export default r;
