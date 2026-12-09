import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateProfile,
  registerSchema,
  loginSchema,
  profileSchema,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.get('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, validateBody(profileSchema), updateProfile);

export default router;
