import { z } from 'zod';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import { isValidMatchCode, normalizeMatchCode } from '../engine/matchCode.js';
import {
  computeMatchState,
  getAvailableBatters,
  getEligibleBowlers,
  validateAndBuildBall,
  validateOpenersSelection,
} from '../engine/cricketEngine.js';
import { serializeMatch } from './matchController.js';
import { buildBallCommentary } from '../engine/commentary.js';
import { computeManOfTheMatch } from '../engine/motm.js';

export const openersSchema = z.object({
  strikerId: z.string().min(1),
  nonStrikerId: z.string().min(1),
  bowlerId: z.string().min(1),
});

export const ballInputSchema = z.object({
  runsOffBat: z.coerce.number().int().min(0).max(6).default(0),
  extraType: z.enum(['none', 'wide', 'noball', 'bye', 'legbye']).default('none'),
  extraRuns: z.coerce.number().int().min(0).max(7).optional(),
  wicket: z
    .object({
      type: z.enum(['bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket']),
      dismissedPlayerId: z.string().optional().nullable(),
      fielderId: z.string().optional().nullable(),
    })
    .nullable()
    .optional(),
});

export const nextPlayerSchema = z.object({
  playerId: z.string().min(1),
});

export async function buildMatchBundle(matchDoc) {
  const balls = await Ball.find({ match: matchDoc._id }).sort({ sequence: 1 }).lean();
  const match = serializeMatch(matchDoc, balls.length);
  const state = computeMatchState(match, balls);
  const innNum = state.currentInningsNumber;
  const availableBatters = getAvailableBatters(match, balls, innNum);
  const eligibleBowlers = getEligibleBowlers(match, balls, innNum);
  const commentary = buildBallCommentary(balls);
  const motm = state.isMatchCompleted ? computeManOfTheMatch(match, balls, state) : null;

  return {
    match,
    state,
    commentary,
    motm,
    balls: balls.map((b) => ({
      id: b._id.toString(),
      innings: b.innings,
      sequence: b.sequence,
      over: b.over,
      ballInOver: b.ballInOver,
      strikerId: b.strikerId.toString(),
      strikerName: b.strikerName,
      nonStrikerId: b.nonStrikerId.toString(),
      nonStrikerName: b.nonStrikerName,
      bowlerId: b.bowlerId.toString(),
      bowlerName: b.bowlerName,
      runsOffBat: b.runsOffBat,
      extraType: b.extraType,
      extraRuns: b.extraRuns,
      isLegal: b.isLegal,
      wicket: b.wicket
        ? {
            type: b.wicket.type,
            dismissedPlayerId: b.wicket.dismissedPlayerId?.toString() || null,
            dismissedPlayerName: b.wicket.dismissedPlayerName || null,
            fielderId: b.wicket.fielderId?.toString() || null,
            fielderName: b.wicket.fielderName || null,
          }
        : null,
      nextBatterId: b.nextBatterId ? b.nextBatterId.toString() : null,
      nextBowlerId: b.nextBowlerId ? b.nextBowlerId.toString() : null,
      timestamp: b.timestamp,
    })),
    availableBatters,
    eligibleBowlers,
  };
}

async function loadScorerMatch(req, res) {
  const code = normalizeMatchCode(req.params.code);
  if (!isValidMatchCode(code)) {
    res.status(400).json({ error: 'Invalid match code format.' });
    return null;
  }
  const match = await Match.findOne({ matchCode: code });
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return null;
  }
  if (match.scorerId.toString() !== req.user._id.toString()) {
    res.status(403).json({ error: 'Only the scorer can record balls or manage the live match.' });
    return null;
  }
  return match;
}

export async function startMatchInnings(req, res, next) {
  try {
    const match = await loadScorerMatch(req, res);
    if (!match) return undefined;

    if (match.teams.A.length < 2 || match.teams.B.length < 2) {
      return res.status(400).json({ error: 'Each team needs at least 2 players before starting.' });
    }
    if (!match.toss || !match.toss.decision) {
      return res.status(400).json({ error: 'Complete the coin toss before starting the match.' });
    }

    const existingBalls = await Ball.find({ match: match._id }).sort({ sequence: 1 }).lean();
    const state = computeMatchState(serializeMatch(match, existingBalls.length), existingBalls);
    if (state.isMatchCompleted) {
      return res.status(409).json({ error: 'Match is already completed.' });
    }

    const innNum = state.currentInningsNumber;
    const check = validateOpenersSelection(match, innNum, req.body);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const nextConfig = [...(match.inningsConfig || [])];
    while (nextConfig.length < 2) nextConfig.push({});
    nextConfig[innNum - 1] = {
      strikerId: req.body.strikerId,
      nonStrikerId: req.body.nonStrikerId,
      bowlerId: req.body.bowlerId,
    };

    const wasSetup = match.status === 'setup';
    match.status = 'live';
    match.inningsConfig = nextConfig;
    await match.save();

    const bundle = await buildMatchBundle(match);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${match.matchCode}`).emit('match:updated', bundle);
      if (wasSetup) {
        io.to(`match:${match.matchCode}`).emit('match:started', bundle);
      }
    }
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
}

export async function recordBall(req, res, next) {
  try {
    const match = await loadScorerMatch(req, res);
    if (!match) return undefined;

    if (match.status !== 'live') {
      return res.status(409).json({ error: 'Match must be live to record deliveries.' });
    }

    const existingBalls = await Ball.find({ match: match._id }).sort({ sequence: 1 }).lean();
    const serialized = serializeMatch(match, existingBalls.length);
    const prevState = computeMatchState(serialized, existingBalls);

    const validation = validateAndBuildBall(serialized, existingBalls, req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const created = await Ball.create(validation.ball);
    const allBalls = [...existingBalls, created.toObject()];
    const nextState = computeMatchState(serialized, allBalls);

    if (nextState.isMatchCompleted) {
      match.status = 'completed';
      match.completedAt = new Date();
      await match.save();
    }

    const celebrationPayload = validation.celebration
      ? { id: created._id.toString(), ...validation.celebration }
      : null;

    const bundle = await buildMatchBundle(match);
    const io = req.app.get('io');
    if (io) {
      const room = `match:${match.matchCode}`;
      io.to(room).emit('match:updated', bundle);
      io.to(room).emit('match:ball', bundle);
      if (celebrationPayload) {
        io.to(room).emit('match:celebration', celebrationPayload);
      }
      if (prevState.currentInningsNumber === 1 && nextState.currentInningsNumber === 2) {
        io.to(room).emit('match:innings-change', bundle);
      }
      if (nextState.isMatchCompleted) {
        io.to(room).emit('match:completed', bundle);
      }
    }

    return res.status(201).json({ ...bundle, celebration: celebrationPayload });
  } catch (err) {
    return next(err);
  }
}

export async function assignNextBatter(req, res, next) {
  try {
    const match = await loadScorerMatch(req, res);
    if (!match) return undefined;

    const balls = await Ball.find({ match: match._id }).sort({ sequence: 1 });
    const serialized = serializeMatch(match, balls.length);
    const state = computeMatchState(serialized, balls);
    const innNum = state.currentInningsNumber;

    if (!state.currentInnings.needsNextBatter) {
      return res.status(400).json({ error: 'Next batter is not needed right now.' });
    }

    const available = getAvailableBatters(serialized, balls, innNum);
    if (!available.some((p) => p.id === req.body.playerId)) {
      return res.status(400).json({ error: 'Selected batter is not available.' });
    }

    let targetBall = null;
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      if (balls[i].innings === innNum && balls[i].wicket?.type && !balls[i].nextBatterId) {
        targetBall = balls[i];
        break;
      }
    }
    if (!targetBall) {
      return res.status(400).json({ error: 'No wicket delivery awaiting next batter.' });
    }

    targetBall.nextBatterId = req.body.playerId;
    await targetBall.save();

    const bundle = await buildMatchBundle(match);
    const io = req.app.get('io');
    if (io) io.to(`match:${match.matchCode}`).emit('match:updated', bundle);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
}

export async function assignNextBowler(req, res, next) {
  try {
    const match = await loadScorerMatch(req, res);
    if (!match) return undefined;

    const balls = await Ball.find({ match: match._id }).sort({ sequence: 1 });
    const serialized = serializeMatch(match, balls.length);
    const state = computeMatchState(serialized, balls);
    const innNum = state.currentInningsNumber;

    if (!state.currentInnings.needsNextBowler) {
      return res.status(400).json({ error: 'Next bowler is not needed right now.' });
    }

    const eligible = getEligibleBowlers(serialized, balls, innNum);
    if (!eligible.some((p) => p.id === req.body.playerId)) {
      return res.status(400).json({ error: 'Selected bowler is not eligible for this over.' });
    }

    let targetBall = null;
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      if (balls[i].innings === innNum && balls[i].isLegal && !balls[i].nextBowlerId) {
        targetBall = balls[i];
        break;
      }
    }
    if (!targetBall) {
      return res.status(400).json({ error: 'No completed over awaiting next bowler.' });
    }

    targetBall.nextBowlerId = req.body.playerId;
    await targetBall.save();

    const bundle = await buildMatchBundle(match);
    const io = req.app.get('io');
    if (io) io.to(`match:${match.matchCode}`).emit('match:updated', bundle);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
}

export async function undoLastBall(req, res, next) {
  try {
    const match = await loadScorerMatch(req, res);
    if (!match) return undefined;

    const lastBall = await Ball.findOne({ match: match._id }).sort({ sequence: -1 });
    if (!lastBall) {
      return res.status(400).json({ error: 'No balls to undo.' });
    }

    await Ball.deleteOne({ _id: lastBall._id });

    if (match.status === 'completed') {
      match.status = 'live';
      match.completedAt = null;
      await match.save();
    }

    const bundle = await buildMatchBundle(match);
    const io = req.app.get('io');
    if (io) {
      const room = `match:${match.matchCode}`;
      io.to(room).emit('match:undo', bundle);
      io.to(room).emit('match:updated', bundle);
    }

    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
}

export async function getFullMatchByCode(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const bundle = await buildMatchBundle(match);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
}
