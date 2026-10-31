import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/resumeController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.listQuery }), c.list);
r.post('/analyze', uploadLimiter, aiLimiter, c.upload.single('file'), c.analyzeUpload);
r.post('/analyze-text', aiLimiter, validate({ body: c.textSchema }), c.analyzeText);
r.post('/portfolio', aiLimiter, validate({ body: c.portfolioSchema }), c.analyzePortfolio);
r.post('/:id/reanalyze', aiLimiter, validate({ params: idParams, body: c.reanalyzeSchema }), c.reanalyze);
r.get('/:id', validate({ params: idParams }), c.get);
r.delete('/:id', validate({ params: idParams }), c.remove);
export default r;
