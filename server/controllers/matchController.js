import { z } from 'zod';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import { generateMatchCode, isValidMatchCode, normalizeMatchCode } from '../engine/matchCode.js';
import { validateMatchSettings } from '../engine/matchSettings.js';
import { getFirstBattingTeam, resolveToss } from '../engine/toss.js';
import { computeMatchState } from '../engine/cricketEngine.js';

export const matchSettingsBodySchema = z.object({
  teamAName: z.string().trim().min(1).max(32),
  teamBName: z.string().trim().min(1).max(32),
  venue: z.string().trim().min(2).max(60),
  oversPerInnings: z.coerce.number().int().min(1).max(50),
  playersPerTeam: z.coerce.number().int().min(2).max(11),
  maxOversPerBowler: z.coerce.number().int().min(1).max(50),
});

export function serializeMatch(matchDoc, ballCount = 0) {
  const m = matchDoc.toObject ? matchDoc.toObject() : matchDoc;
  return {
    id: m._id.toString(),
    matchCode: m.matchCode,
    scorerId: m.scorerId.toString(),
    status: m.status,
    venue: m.venue,
    settings: m.settings,
    teams: {
      A: (m.teams?.A || []).map((p) => ({
        id: p._id.toString(),
        name: p.name,
        joinedViaLink: Boolean(p.joinedViaLink),
        role: p.role || 'all-rounder',
        battingStyle: p.battingStyle || 'right-hand',
        bowlingArm: p.bowlingArm || 'right-arm',
        bowlingStyle: p.bowlingStyle || 'medium',
        linkedUserId: p.linkedUserId ? p.linkedUserId.toString() : null,
      })),
      B: (m.teams?.B || []).map((p) => ({
        id: p._id.toString(),
        name: p.name,
        joinedViaLink: Boolean(p.joinedViaLink),
        role: p.role || 'all-rounder',
        battingStyle: p.battingStyle || 'right-hand',
        bowlingArm: p.bowlingArm || 'right-arm',
        bowlingStyle: p.bowlingStyle || 'medium',
        linkedUserId: p.linkedUserId ? p.linkedUserId.toString() : null,
      })),
    },
    toss: m.toss || null,
    firstBattingTeam: getFirstBattingTeam(m.toss),
    inningsConfig: m.inningsConfig || [null, null],
    ballCount,
    settingsLocked: ballCount > 0 || m.status !== 'setup',
    completedAt: m.completedAt,
    createdAt: m.createdAt,
  };
}

export async function listMatches(_req, res, next) {
  try {
    const matches = await Match.find().sort({ createdAt: -1 }).limit(100);
    const matchIds = matches.map((m) => m._id);
    const allBalls = await Ball.find({ match: { $in: matchIds } }).sort({ sequence: 1 }).lean();
    const ballsByMatch = new Map();
    for (const b of allBalls) {
      const k = b.match.toString();
      if (!ballsByMatch.has(k)) ballsByMatch.set(k, []);
      ballsByMatch.get(k).push(b);
    }

    return res.json({
      matches: matches.map((m) => {
        const mBalls = ballsByMatch.get(m._id.toString()) || [];
        const base = serializeMatch(m, mBalls.length);
        const st = computeMatchState(base, mBalls);
        return {
          ...base,
          resultSummary: st.result?.summaryText || null,
          scoreSummary:
            mBalls.length > 0
              ? `${st.innings[0].battingTeamName} ${st.innings[0].totalRuns}/${st.innings[0].wickets}` +
                (st.innings[0].isCompleted
                  ? ` • ${st.innings[1].battingTeamName} ${st.innings[1].totalRuns}/${st.innings[1].wickets}`
                  : '')
              : null,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMatchByCode(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const ballCount = await Ball.countDocuments({ match: match._id });
    return res.json({ match: serializeMatch(match, ballCount) });
  } catch (err) {
    return next(err);
  }
}

export async function createMatch(req, res, next) {
  try {
    const check = validateMatchSettings(req.body);
    if (!check.valid) {
      return res.status(400).json({ error: check.errors[0] });
    }

    let matchCode = null;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = generateMatchCode();
      const exists = await Match.exists({ matchCode: candidate });
      if (!exists) {
        matchCode = candidate;
        break;
      }
    }
    if (!matchCode) {
      return res.status(503).json({ error: 'Could not allocate a unique match code. Please retry.' });
    }

    const match = await Match.create({
      matchCode,
      scorerId: req.user._id,
      status: 'setup',
      venue: check.data.venue,
      settings: {
        teamAName: check.data.teamAName,
        teamBName: check.data.teamBName,
        oversPerInnings: check.data.oversPerInnings,
        playersPerTeam: check.data.playersPerTeam,
        maxOversPerBowler: check.data.maxOversPerBowler,
      },
      teams: { A: [], B: [] },
    });

    return res.status(201).json({ match: serializeMatch(match, 0) });
  } catch (err) {
    return next(err);
  }
}

export async function updateMatchSettings(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (match.scorerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the match creator (scorer) can edit settings.' });
    }

    const ballCount = await Ball.countDocuments({ match: match._id });
    if (ballCount > 0 || match.status !== 'setup') {
      return res.status(409).json({
        error: 'Match settings are locked after the match has started or the first ball is bowled.',
      });
    }

    const maxJoined = Math.max(match.teams.A.length, match.teams.B.length);
    const check = validateMatchSettings(req.body, { minPlayersAllowed: maxJoined });
    if (!check.valid) {
      return res.status(400).json({ error: check.errors[0] });
    }

    match.venue = check.data.venue;
    match.settings = {
      teamAName: check.data.teamAName,
      teamBName: check.data.teamBName,
      oversPerInnings: check.data.oversPerInnings,
      playersPerTeam: check.data.playersPerTeam,
      maxOversPerBowler: check.data.maxOversPerBowler,
    };
    await match.save();

    const payload = serializeMatch(match, 0);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${match.matchCode}`).emit('match:updated', { match: payload });
    }

    return res.json({ match: payload });
  } catch (err) {
    return next(err);
  }
}

export const playerInputSchema = z.object({
  name: z
    .string()
    .transform((v) => v.replace(/\s+/g, ' ').trim())
    .refine((v) => v.length >= 2 && v.length <= 25, 'Player name must be 2 to 25 characters.'),
  team: z.enum(['A', 'B']),
  role: z.enum(['batter', 'bowler', 'all-rounder']).optional().default('all-rounder'),
  battingStyle: z.enum(['right-hand', 'left-hand']).optional().default('right-hand'),
  bowlingArm: z.enum(['right-arm', 'left-arm']).optional().default('right-arm'),
  bowlingStyle: z
    .enum(['fast', 'medium', 'off-spin', 'leg-spin', 'orthodox', 'chinaman', 'none'])
    .optional()
    .default('medium'),
});

function hasDuplicatePlayerName(match, cleanName) {
  const target = cleanName.toLowerCase();
  const inA = (match.teams?.A || []).some((p) => p.name.trim().toLowerCase() === target);
  const inB = (match.teams?.B || []).some((p) => p.name.trim().toLowerCase() === target);
  return inA || inB;
}

function emitMatchUpdate(req, match, ballCount = 0) {
  const payload = serializeMatch(match, ballCount);
  const io = req.app.get('io');
  if (io) {
    io.to(`match:${match.matchCode}`).emit('match:updated', { match: payload });
  }
  return payload;
}

async function handleAddPlayer(req, res, next, { joinedViaLink, requireScorer }) {
  try {
    const code = normalizeMatchCode(req.params.code);
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (requireScorer && match.scorerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the scorer can manage players.' });
    }
    if (match.status !== 'setup') {
      return res.status(409).json({ error: 'Players cannot be added after the match has started.' });
    }

    const { name, team, role, battingStyle, bowlingArm, bowlingStyle } = req.body;
    if (hasDuplicatePlayerName(match, name)) {
      return res.status(409).json({ error: `"${name}" is already in this match.` });
    }

    const maxPlayers = match.settings.playersPerTeam;
    const targetList = match.teams[team];
    const otherKey = team === 'A' ? 'B' : 'A';
    const otherList = match.teams[otherKey];

    if (targetList.length >= maxPlayers) {
      if (otherList.length >= maxPlayers) {
        return res.status(409).json({ error: 'Both teams are full.' });
      }
      const chosenName = team === 'A' ? match.settings.teamAName : match.settings.teamBName;
      const otherName = otherKey === 'A' ? match.settings.teamAName : match.settings.teamBName;
      return res.status(409).json({
        error: `${chosenName} is full (${maxPlayers}/${maxPlayers}). Try joining ${otherName}.`,
      });
    }

    const alreadyLinkedInMatch =
      req.user &&
      [...match.teams.A, ...match.teams.B].some(
        (p) => p.linkedUserId && p.linkedUserId.toString() === req.user._id.toString()
      );

    match.teams[team].push({
      name,
      joinedViaLink,
      role: role || 'all-rounder',
      battingStyle: battingStyle || 'right-hand',
      bowlingArm: bowlingArm || 'right-arm',
      bowlingStyle: role === 'batter' ? 'none' : bowlingStyle || 'medium',
      linkedUserId: joinedViaLink && req.user && !alreadyLinkedInMatch ? req.user._id : null,
    });
    await match.save();

    const payload = emitMatchUpdate(req, match, 0);
    return res.status(201).json({ match: payload });
  } catch (err) {
    return next(err);
  }
}

export function joinMatchByLink(req, res, next) {
  return handleAddPlayer(req, res, next, { joinedViaLink: true, requireScorer: false });
}

export function addPlayerManually(req, res, next) {
  return handleAddPlayer(req, res, next, { joinedViaLink: false, requireScorer: true });
}

export async function movePlayer(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    const { playerId } = req.params;
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (match.scorerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the scorer can move players.' });
    }
    if (match.status !== 'setup') {
      return res.status(409).json({ error: 'Players cannot be moved after the match has started.' });
    }

    let fromKey = 'A';
    let idx = match.teams.A.findIndex((p) => p._id.toString() === playerId);
    if (idx === -1) {
      fromKey = 'B';
      idx = match.teams.B.findIndex((p) => p._id.toString() === playerId);
    }
    if (idx === -1) {
      return res.status(404).json({ error: 'Player not found in this match.' });
    }

    const toKey = fromKey === 'A' ? 'B' : 'A';
    if (match.teams[toKey].length >= match.settings.playersPerTeam) {
      const toName = toKey === 'A' ? match.settings.teamAName : match.settings.teamBName;
      return res.status(409).json({ error: `${toName} is already full.` });
    }

    const [player] = match.teams[fromKey].splice(idx, 1);
    match.teams[toKey].push(player);
    await match.save();

    const payload = emitMatchUpdate(req, match, 0);
    return res.json({ match: payload });
  } catch (err) {
    return next(err);
  }
}

export async function removePlayer(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    const { playerId } = req.params;
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (match.scorerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the scorer can remove players.' });
    }
    if (match.status !== 'setup') {
      return res.status(409).json({ error: 'Players cannot be removed after the match has started.' });
    }

    const beforeCount = match.teams.A.length + match.teams.B.length;
    match.teams.A = match.teams.A.filter((p) => p._id.toString() !== playerId);
    match.teams.B = match.teams.B.filter((p) => p._id.toString() !== playerId);
    if (match.teams.A.length + match.teams.B.length === beforeCount) {
      return res.status(404).json({ error: 'Player not found in this match.' });
    }

    await match.save();
    const payload = emitMatchUpdate(req, match, 0);
    return res.json({ match: payload });
  } catch (err) {
    return next(err);
  }
}

export const tossFlipSchema = z.object({
  calledByTeam: z.enum(['A', 'B']),
  call: z.enum(['heads', 'tails']),
});

export const tossDecisionSchema = z.object({
  decision: z.enum(['bat', 'bowl']),
});

export async function flipToss(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (match.scorerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the scorer can run the coin toss.' });
    }
    if (match.status !== 'setup') {
      return res.status(409).json({ error: 'Toss is final once the match is live.' });
    }
    if (match.teams.A.length < 2 || match.teams.B.length < 2) {
      return res.status(400).json({ error: 'Each team must have at least 2 players before the toss.' });
    }

    const tossOutcome = resolveToss({
      calledByTeam: req.body.calledByTeam,
      call: req.body.call,
    });

    match.toss = {
      ...tossOutcome,
      decision: null,
      completedAt: new Date(),
    };
    await match.save();

    const payload = emitMatchUpdate(req, match, 0);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${match.matchCode}`).emit('match:toss', { match: payload, toss: payload.toss });
    }
    return res.json({ match: payload });
  } catch (err) {
    return next(err);
  }
}

export async function chooseTossDecision(req, res, next) {
  try {
    const code = normalizeMatchCode(req.params.code);
    if (!isValidMatchCode(code)) {
      return res.status(400).json({ error: 'Invalid match code format.' });
    }
    const match = await Match.findOne({ matchCode: code });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (match.scorerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the scorer can record the toss decision.' });
    }
    if (match.status !== 'setup') {
      return res.status(409).json({ error: 'Toss decision is final once the match is live.' });
    }
    if (!match.toss || !match.toss.winnerTeam) {
      return res.status(400).json({ error: 'Flip the coin before choosing bat or bowl.' });
    }

    match.toss.decision = req.body.decision;
    await match.save();

    const payload = emitMatchUpdate(req, match, 0);
    const io = req.app.get('io');
    if (io) {
      io.to(`match:${match.matchCode}`).emit('match:toss', { match: payload, toss: payload.toss });
    }
    return res.json({ match: payload });
  } catch (err) {
    return next(err);
  }
}
