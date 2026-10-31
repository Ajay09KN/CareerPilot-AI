import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimit.js';
import * as c from '../controllers/authController.js';

const r = Router();

r.post('/register', authLimiter, validate({ body: c.registerSchema }), c.register);
r.post('/login', authLimiter, validate({ body: c.loginSchema }), c.login);
r.post('/logout', c.logout);
r.get('/me', requireAuth, c.me);
r.post('/forgot-password', passwordResetLimiter, validate({ body: c.forgotSchema }), c.forgotPassword);
r.post('/reset-password', passwordResetLimiter, validate({ body: c.resetSchema }), c.resetPassword);
r.post('/change-password', requireAuth, authLimiter, validate({ body: c.changePasswordSchema }), c.changePassword);
r.delete('/account', requireAuth, authLimiter, validate({ body: c.deleteAccountSchema }), c.deleteAccount);

export default r;
