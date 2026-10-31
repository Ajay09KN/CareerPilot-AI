import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/careerController.js';

const r = Router();
r.use(requireAuth);
r.post('/recommend', aiLimiter, validate({ body: c.recommendSchema }), c.recommend);
r.post('/compare', validate({ body: c.compareSchema }), c.compareRoles);
r.get('/latest', c.latestRecommendation);
r.get('/', validate({ query: c.listQuery }), c.listRecommendations);
r.get('/:id', validate({ params: idParams }), c.getRecommendation);
r.delete('/:id', validate({ params: idParams }), c.deleteRecommendation);
export default r;
