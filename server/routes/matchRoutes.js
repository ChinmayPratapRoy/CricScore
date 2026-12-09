import { Router } from 'express';
import {
  listMatches,
  createMatch,
  updateMatchSettings,
  joinMatchByLink,
  addPlayerManually,
  movePlayer,
  removePlayer,
  flipToss,
  chooseTossDecision,
  matchSettingsBodySchema,
  playerInputSchema,
  tossFlipSchema,
  tossDecisionSchema,
} from '../controllers/matchController.js';
import {
  assignNextBatter,
  assignNextBowler,
  ballInputSchema,
  getFullMatchByCode,
  nextPlayerSchema,
  openersSchema,
  recordBall,
  startMatchInnings,
  undoLastBall,
} from '../controllers/scoringController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { joinLimiter, scoringLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.get('/', listMatches);
router.get('/:code', getFullMatchByCode);
router.post('/', requireAuth, validateBody(matchSettingsBodySchema), createMatch);
router.patch('/:code', requireAuth, validateBody(matchSettingsBodySchema), updateMatchSettings);

// Public join via link (rate-limited, no login required)
router.post('/:code/join', joinLimiter, optionalAuth, validateBody(playerInputSchema), joinMatchByLink);

// Scorer manual player management
router.post('/:code/players', requireAuth, validateBody(playerInputSchema), addPlayerManually);
router.patch('/:code/players/:playerId/move', requireAuth, movePlayer);
router.delete('/:code/players/:playerId', requireAuth, removePlayer);

// Server-side coin toss
router.post('/:code/toss/flip', requireAuth, validateBody(tossFlipSchema), flipToss);
router.post('/:code/toss/decision', requireAuth, validateBody(tossDecisionSchema), chooseTossDecision);

// Live scoring (scorer-only)
router.post('/:code/start', requireAuth, validateBody(openersSchema), startMatchInnings);
router.post('/:code/balls', requireAuth, scoringLimiter, validateBody(ballInputSchema), recordBall);
router.post('/:code/next-batter', requireAuth, scoringLimiter, validateBody(nextPlayerSchema), assignNextBatter);
router.post('/:code/next-bowler', requireAuth, scoringLimiter, validateBody(nextPlayerSchema), assignNextBowler);
router.delete('/:code/balls/last', requireAuth, scoringLimiter, undoLastBall);

export default router;
