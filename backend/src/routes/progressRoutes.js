import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import * as c from '../controllers/progressController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.seriesQuery }), c.overview);
r.get('/series', validate({ query: c.seriesQuery }), c.series);
r.get('/achievements', c.achievementsList);
r.post('/log', validate({ body: c.logSchema }), c.log);
export default r;
