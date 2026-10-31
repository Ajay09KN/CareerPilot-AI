import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/chatController.js';

const r = Router();
r.use(requireAuth);
r.post('/send', aiLimiter, validate({ body: c.sendSchema }), c.send);
r.get('/conversations', validate({ query: c.listQuery }), c.list);
r.get('/conversations/:id', validate({ params: idParams }), c.get);
r.patch('/conversations/:id', validate({ params: idParams, body: c.renameSchema }), c.rename);
r.delete('/conversations/:id', validate({ params: idParams }), c.remove);
export default r;
