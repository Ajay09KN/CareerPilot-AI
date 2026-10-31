import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/interviewController.js';

const r = Router();
r.use(requireAuth);
r.get('/stats', c.stats);
r.get('/sessions', validate({ query: c.listQuery }), c.listSessions);
r.post('/sessions', aiLimiter, validate({ body: c.createSchema }), c.createSession);
r.get('/sessions/:id', validate({ params: idParams }), c.getSession);
r.post('/sessions/:id/questions/:qid/answer', aiLimiter, validate({ params: c.answerParams, body: c.answerSchema }), c.answer);
r.post('/sessions/:id/finish', validate({ params: idParams }), c.finish);
r.delete('/sessions/:id', validate({ params: idParams }), c.removeSession);
export default r;
