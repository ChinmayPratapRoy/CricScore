import { z } from 'zod';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import { formatOvers, formatRunRate } from '../engine/cricketEngine.js';

export const claimProfileSchema = z.object({
  playerName: z
    .string()
    .transform((v) => v.replace(/\s+/g, ' ').trim())
    .refine((v) => v.length >= 2 && v.length <= 25, 'Player name must be 2 to 25 characters.'),
});

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getCareerStats(_req, res, next) {
  try {
    const completedMatches = await Match.find({ status: 'completed' }).lean();
    if (completedMatches.length === 0) {
      return res.json({
        matchesCount: 0,
        batting: [],
        bowling: [],
        topRunScorers: [],
        topWicketTakers: [],
        claimableNames: [],
      });
    }

    const matchIds = completedMatches.map((m) => m._id);

    // Build identity map from match player subdocuments so linked accounts unify stats across matches
    const playerIdentityMap = new Map();
    const unclaimedCounts = new Map();
    for (const m of completedMatches) {
      for (const p of [...(m.teams?.A || []), ...(m.teams?.B || [])]) {
        const pid = p._id.toString();
        const key = p.linkedUserId
          ? `user:${p.linkedUserId.toString()}`
          : `name:${p.name.trim().toLowerCase()}`;
        playerIdentityMap.set(pid, { key, name: p.name.trim() });
        if (!p.linkedUserId) {
          const lower = p.name.trim().toLowerCase();
          if (!unclaimedCounts.has(lower)) {
            unclaimedCounts.set(lower, { name: p.name.trim(), count: 0 });
          }
          unclaimedCounts.get(lower).count += 1;
        }
      }
    }

    // MongoDB Aggregation #1: Per-match, per-innings batting stats from Ball collection
    const battingAgg = await Ball.aggregate([
      { $match: { match: { $in: matchIds } } },
      {
        $group: {
          _id: { match: '$match', innings: '$innings', playerId: '$strikerId' },
          playerName: { $last: '$strikerName' },
          runs: { $sum: '$runsOffBat' },
          ballsFaced: {
            $sum: { $cond: [{ $ne: ['$extraType', 'wide'] }, 1, 0] },
          },
          fours: {
            $sum: { $cond: [{ $eq: ['$runsOffBat', 4] }, 1, 0] },
          },
          sixes: {
            $sum: { $cond: [{ $eq: ['$runsOffBat', 6] }, 1, 0] },
          },
        },
      },
    ]);

    // MongoDB Aggregation #2: All dismissals per match+innings from Ball collection (catches non-striker run-outs too)
    const dismissalsAgg = await Ball.aggregate([
      {
        $match: {
          match: { $in: matchIds },
          wicket: { $ne: null },
          'wicket.type': { $type: 'string' },
          'wicket.dismissedPlayerId': { $ne: null },
        },
      },
      {
        $group: {
          _id: {
            match: '$match',
            innings: '$innings',
            playerId: '$wicket.dismissedPlayerId',
          },
          playerName: { $last: '$wicket.dismissedPlayerName' },
        },
      },
    ]);

    // MongoDB Aggregation #3: Per-match, per-over bowling stats (for maidens + match best figures)
    const bowlingOverAgg = await Ball.aggregate([
      { $match: { match: { $in: matchIds } } },
      {
        $group: {
          _id: {
            match: '$match',
            innings: '$innings',
            bowlerId: '$bowlerId',
            over: '$over',
          },
          bowlerName: { $last: '$bowlerName' },
          legalBalls: { $sum: { $cond: ['$isLegal', 1, 0] } },
          runsConceded: {
            $sum: {
              $add: [
                '$runsOffBat',
                {
                  $cond: [{ $in: ['$extraType', ['wide', 'noball']] }, '$extraRuns', 0],
                },
              ],
            },
          },
            wickets: {
              $sum: {
                $cond: [
                  {
                    $in: [
                      { $ifNull: ['$wicket.type', ''] },
                      ['bowled', 'caught', 'lbw', 'stumped', 'hitwicket'],
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
        },
      },
      {
        $group: {
          _id: {
            match: '$_id.match',
            innings: '$_id.innings',
            bowlerId: '$_id.bowlerId',
          },
          bowlerName: { $last: '$bowlerName' },
          legalBalls: { $sum: '$legalBalls' },
          runsConceded: { $sum: '$runsConceded' },
          wickets: { $sum: '$wickets' },
          maidens: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$legalBalls', 6] }, { $eq: ['$runsConceded', 0] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    // Merge batting & dismissals
    const dismissedKeys = new Set(
      dismissalsAgg.map(
        (d) => `${d._id.match.toString()}:${d._id.innings}:${d._id.playerId.toString()}`
      )
    );
    const inningsBatMap = new Map();
    for (const row of battingAgg) {
      const k = `${row._id.match.toString()}:${row._id.innings}:${row._id.playerId.toString()}`;
      inningsBatMap.set(k, {
        matchId: row._id.match.toString(),
        playerId: row._id.playerId.toString(),
        playerName: row.playerName,
        runs: row.runs,
        ballsFaced: row.ballsFaced,
        fours: row.fours,
        sixes: row.sixes,
        isOut: dismissedKeys.has(k),
      });
    }
    for (const d of dismissalsAgg) {
      const k = `${d._id.match.toString()}:${d._id.innings}:${d._id.playerId.toString()}`;
      if (!inningsBatMap.has(k)) {
        inningsBatMap.set(k, {
          matchId: d._id.match.toString(),
          playerId: d._id.playerId.toString(),
          playerName: d.playerName || 'Batter',
          runs: 0,
          ballsFaced: 0,
          fours: 0,
          sixes: 0,
          isOut: true,
        });
      }
    }

    const careerBat = new Map();
    for (const entry of inningsBatMap.values()) {
      const ident = playerIdentityMap.get(entry.playerId) || {
        key: `name:${entry.playerName.trim().toLowerCase()}`,
        name: entry.playerName.trim(),
      };
      if (!careerBat.has(ident.key)) {
        careerBat.set(ident.key, {
          id: ident.key,
          name: ident.name,
          matchesSet: new Set(),
          innings: 0,
          notOuts: 0,
          runs: 0,
          ballsFaced: 0,
          highestScore: 0,
          highestNotOut: false,
          fours: 0,
          sixes: 0,
        });
      }
      const c = careerBat.get(ident.key);
      c.matchesSet.add(entry.matchId);
      c.innings += 1;
      if (!entry.isOut) c.notOuts += 1;
      c.runs += entry.runs;
      c.ballsFaced += entry.ballsFaced;
      c.fours += entry.fours;
      c.sixes += entry.sixes;
      if (
        entry.runs > c.highestScore ||
        (entry.runs === c.highestScore && !entry.isOut && !c.highestNotOut)
      ) {
        c.highestScore = entry.runs;
        c.highestNotOut = !entry.isOut;
      }
    }

    const batting = Array.from(careerBat.values())
      .map((b) => {
        const outs = b.innings - b.notOuts;
        return {
          id: b.id,
          name: b.name,
          matches: b.matchesSet.size,
          innings: b.innings,
          notOuts: b.notOuts,
          runs: b.runs,
          ballsFaced: b.ballsFaced,
          highestLabel: `${b.highestScore}${b.highestNotOut ? '*' : ''}`,
          average: outs > 0 ? (b.runs / outs).toFixed(2) : b.runs > 0 ? '∞' : '0.00',
          strikeRate: b.ballsFaced > 0 ? ((b.runs / b.ballsFaced) * 100).toFixed(1) : '0.0',
          fours: b.fours,
          sixes: b.sixes,
        };
      })
      .sort((a, b) => b.runs - a.runs || Number(b.strikeRate) - Number(a.strikeRate));

    const careerBowl = new Map();
    for (const row of bowlingOverAgg) {
      const pid = row._id.bowlerId.toString();
      const ident = playerIdentityMap.get(pid) || {
        key: `name:${(row.bowlerName || 'Bowler').trim().toLowerCase()}`,
        name: (row.bowlerName || 'Bowler').trim(),
      };
      if (!careerBowl.has(ident.key)) {
        careerBowl.set(ident.key, {
          id: ident.key,
          name: ident.name,
          legalBalls: 0,
          maidens: 0,
          runsConceded: 0,
          wickets: 0,
          bestWickets: -1,
          bestRuns: 9999,
        });
      }
      const c = careerBowl.get(ident.key);
      c.legalBalls += row.legalBalls;
      c.maidens += row.maidens;
      c.runsConceded += row.runsConceded;
      c.wickets += row.wickets;
      if (
        row.wickets > c.bestWickets ||
        (row.wickets === c.bestWickets && row.runsConceded < c.bestRuns)
      ) {
        c.bestWickets = row.wickets;
        c.bestRuns = row.runsConceded;
      }
    }

    const bowling = Array.from(careerBowl.values())
      .map((bw) => ({
        id: bw.id,
        name: bw.name,
        oversText: formatOvers(bw.legalBalls),
        maidens: bw.maidens,
        runsConceded: bw.runsConceded,
        wickets: bw.wickets,
        average: bw.wickets > 0 ? (bw.runsConceded / bw.wickets).toFixed(2) : '—',
        economy: formatRunRate(bw.runsConceded, bw.legalBalls),
        bestFigures: bw.bestWickets >= 0 ? `${bw.bestWickets}/${bw.bestRuns}` : '—',
      }))
      .sort((a, b) => b.wickets - a.wickets || Number(a.economy) - Number(b.economy));

    return res.json({
      matchesCount: completedMatches.length,
      batting,
      bowling,
      topRunScorers: batting.slice(0, 10),
      topWicketTakers: bowling.slice(0, 10),
      claimableNames: Array.from(unclaimedCounts.values()),
    });
  } catch (err) {
    return next(err);
  }
}

export async function claimPlayerProfile(req, res, next) {
  try {
    const { playerName } = req.body;
    const nameRegex = new RegExp(`^${escapeRegex(playerName)}$`, 'i');

    const resA = await Match.updateMany(
      { 'teams.A': { $elemMatch: { name: nameRegex, linkedUserId: null } } },
      { $set: { 'teams.A.$[p].linkedUserId': req.user._id } },
      { arrayFilters: [{ 'p.name': nameRegex, 'p.linkedUserId': null }] }
    );
    const resB = await Match.updateMany(
      { 'teams.B': { $elemMatch: { name: nameRegex, linkedUserId: null } } },
      { $set: { 'teams.B.$[p].linkedUserId': req.user._id } },
      { arrayFilters: [{ 'p.name': nameRegex, 'p.linkedUserId': null }] }
    );

    const linkedCount = (resA.modifiedCount || 0) + (resB.modifiedCount || 0);
    return res.json({
      ok: true,
      linkedMatches: linkedCount,
      message:
        linkedCount > 0
          ? `Linked "${playerName}" across ${linkedCount} match team record(s) to your account.`
          : `No unclaimed "${playerName}" entries found.`,
    });
  } catch (err) {
    return next(err);
  }
}
