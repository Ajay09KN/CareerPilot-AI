import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as c from '../controllers/dashboardController.js';

const r = Router();
r.use(requireAuth);
r.get('/', c.overview);
export default r;
