import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import * as c from '../controllers/settingsController.js';

const r = Router();
r.use(requireAuth);
r.get('/', c.getSettings);
r.put('/preferences', validate({ body: c.prefsSchema }), c.updatePreferences);
export default r;
