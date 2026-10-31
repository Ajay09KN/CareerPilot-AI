import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/notificationController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.listQuery }), c.list);
r.get('/unread-count', c.unreadCount);
r.post('/read-all', c.markAllRead);
r.delete('/read', c.clearAll);
r.patch('/:id/read', validate({ params: idParams }), c.markRead);
r.delete('/:id', validate({ params: idParams }), c.remove);
export default r;
