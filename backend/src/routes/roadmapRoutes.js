import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { idParams, pageQuery } from '../utils/zodCommon.js';
import * as c from '../controllers/roadmapController.js';

const r = Router();
r.use(requireAuth);
const listQuery = pageQuery.extend({ status: z.enum(['active', 'paused', 'completed', 'archived']).optional() });

r.get('/', validate({ query: listQuery }), c.list);
r.post('/generate', aiLimiter, validate({ body: c.generateSchema }), c.generate);

// task-level routes must be declared before "/:id"
r.patch('/tasks/:taskId', validate({ params: c.taskParams, body: c.patchTaskSchema }), c.patchTask);
r.post('/tasks/:taskId/struggle', validate({ params: c.taskParams, body: c.struggleSchema }), c.reportStruggle);
r.delete('/tasks/:taskId', validate({ params: c.taskParams }), c.removeTask);

r.get('/:id', validate({ params: idParams }), c.get);
r.patch('/:id', validate({ params: idParams, body: c.patchRoadmapSchema }), c.patch);
r.delete('/:id', validate({ params: idParams }), c.remove);
r.post('/:id/regenerate', aiLimiter, validate({ params: idParams, body: c.regenerateSchema }), c.regenerate);
r.post('/:id/tasks', validate({ params: idParams, body: c.addTaskSchema }), c.addTask);
export default r;
