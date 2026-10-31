import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import * as c from '../controllers/profileController.js';

const r = Router();
r.use(requireAuth);
r.get('/', c.getProfile);
r.put('/', validate({ body: c.profileSchema }), c.updateProfile);
r.post('/onboarding', validate({ body: c.profileSchema }), c.completeOnboarding);
r.post('/onboarding/skip', c.skipOnboarding);
r.get('/skill-suggestions', c.suggestSkillNames);
export default r;
