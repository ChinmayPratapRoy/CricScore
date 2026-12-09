import { Router } from 'express';
import {
  claimPlayerProfile,
  claimProfileSchema,
  getCareerStats,
} from '../controllers/statsController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/', getCareerStats);
router.post('/claim', requireAuth, validateBody(claimProfileSchema), claimPlayerProfile);

export default router;
