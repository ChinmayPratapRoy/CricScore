import { getFirstBattingTeam } from './toss.js';

export const WICKET_TYPES = ['bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket'];

export const WICKET_LABELS = {
  bowled: 'Bowled',
  caught: 'Caught',
  lbw: 'LBW',
  runout: 'Run out',
  stumped: 'Stumped',
  hitwicket: 'Hit wicket',
};

function toId(val) {
  return val ? val.toString() : null;
}

export function formatOvers(legalBalls) {
  const b = Math.max(0, Number(legalBalls) || 0);
  return `${Math.floor(b / 6)}.${b % 6}`;
}

export function formatRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return (runs / (legalBalls / 6)).toFixed(2);
}

export function formatDeliveryChip(ball) {
  const wSuffix = ball.wicket?.type ? '+W' : '';
  if (ball.extraType === 'wide') {
    const extra = Math.max(0, (ball.extraRuns || 1) - 1);
    return (extra > 0 ? `Wd+${extra}` : 'Wd') + wSuffix;
  }
  if (ball.extraType === 'noball') {
    return (ball.runsOffBat > 0 ? `Nb+${ball.runsOffBat}` : 'Nb') + wSuffix;
  }
  if (ball.extraType === 'bye') {
    return `${ball.extraRuns || 0}b` + wSuffix;
  }
  if (ball.extraType === 'legbye') {
    return `${ball.extraRuns || 0}lb` + wSuffix;
  }
  if (ball.wicket?.type) {
    return ball.runsOffBat > 0 ? `${ball.runsOffBat}+W` : 'W';
  }
  return String(ball.runsOffBat ?? 0);
}

export function formatDismissalText(wicket, playerMap, bowlerName) {
  if (!wicket || !wicket.type) return 'not out';
  const fName = wicket.fielderName || (wicket.fielderId ? playerMap.get(toId(wicket.fielderId))?.name : '') || '';
  const bName = bowlerName || 'Bowler';

  switch (wicket.type) {
    case 'bowled':
      return `b ${bName}`;
    case 'caught':
      if (wicket.fielderId && wicket.bowlerId && toId(wicket.fielderId) === toId(wicket.bowlerId)) {
        return `c & b ${bName}`;
      }
      return fName ? `c ${fName} b ${bName}` : `c sub b ${bName}`;
    case 'lbw':
      return `lbw b ${bName}`;
    case 'stumped':
      return fName ? `st ${fName} b ${bName}` : `st b ${bName}`;
    case 'hitwicket':
      return `hit wicket b ${bName}`;
    case 'runout':
      return fName ? `run out (${fName})` : 'run out';
    default:
      return 'out';
  }
}

export function getTeamKeysForInnings(match, inningsNumber) {
  const firstBatting = getFirstBattingTeam(match.toss) || 'A';
  const battingTeamKey = inningsNumber === 1 ? firstBatting : firstBatting === 'A' ? 'B' : 'A';
  const bowlingTeamKey = battingTeamKey === 'A' ? 'B' : 'A';
  return { battingTeamKey, bowlingTeamKey };
}

function buildPlayerMap(match) {
  const map = new Map();
  for (const p of match.teams?.A || []) {
    map.set(toId(p.id || p._id), { id: toId(p.id || p._id), name: p.name, teamKey: 'A' });
  }
  for (const p of match.teams?.B || []) {
    map.set(toId(p.id || p._id), { id: toId(p.id || p._id), name: p.name, teamKey: 'B' });
  }
  return map;
}

export function computeInningsState(match, inningsNumber, balls, target = null) {
  const s = match.settings;
  const { battingTeamKey, bowlingTeamKey } = getTeamKeysForInnings(match, inningsNumber);
  const battingTeamName = battingTeamKey === 'A' ? s.teamAName : s.teamBName;
  const bowlingTeamName = bowlingTeamKey === 'A' ? s.teamAName : s.teamBName;
  const battingSquad = (match.teams?.[battingTeamKey] || []).map((p) => ({
    id: toId(p.id || p._id),
    name: p.name,
  }));
  const playerMap = buildPlayerMap(match);

  const maxWickets = Math.max(1, s.playersPerTeam - 1);
  const maxLegalBalls = s.oversPerInnings * 6;
  const config = match.inningsConfig?.[inningsNumber - 1] || null;
  const innBalls = (balls || [])
    .filter((b) => b.innings === inningsNumber)
    .sort((a, b) => a.sequence - b.sequence);

  let totalRuns = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };

  const battingMap = new Map();
  const battingOrder = [];
  const ensureBatter = (id, fallbackName = 'Batter') => {
    const strId = toId(id);
    if (!strId) return null;
    if (!battingMap.has(strId)) {
      battingMap.set(strId, {
        playerId: strId,
        name: playerMap.get(strId)?.name || fallbackName,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: '0.0',
        isOut: false,
        dismissalText: 'not out',
      });
      battingOrder.push(strId);
    }
    return battingMap.get(strId);
  };

  const bowlingMap = new Map();
  const bowlingOrder = [];
  const ensureBowler = (id, fallbackName = 'Bowler') => {
    const strId = toId(id);
    if (!strId) return null;
    if (!bowlingMap.has(strId)) {
      bowlingMap.set(strId, {
        playerId: strId,
        name: playerMap.get(strId)?.name || fallbackName,
        legalBalls: 0,
        oversText: '0.0',
        maidens: 0,
        runs: 0,
        wickets: 0,
        economy: '0.00',
        wides: 0,
        noBalls: 0,
      });
      bowlingOrder.push(strId);
    }
    return bowlingMap.get(strId);
  };

  let strikerId = toId(config?.strikerId);
  let nonStrikerId = toId(config?.nonStrikerId);
  let bowlerId = toId(config?.bowlerId);
  let lastCompletedOverBowlerId = null;

  if (strikerId) ensureBatter(strikerId);
  if (nonStrikerId) ensureBatter(nonStrikerId);
  if (bowlerId) ensureBowler(bowlerId);

  const fallOfWickets = [];
  const partnerships = [];
  let activePartnership =
    strikerId && nonStrikerId
      ? {
          batter1Id: strikerId,
          batter2Id: nonStrikerId,
          batter1Name: playerMap.get(strikerId)?.name || 'Batter',
          batter2Name: playerMap.get(nonStrikerId)?.name || 'Batter',
          runs: 0,
          balls: 0,
          isUnbroken: true,
        }
      : null;

  const overSummaries = [];
  let activeOverRuns = 0;
  let activeOverBowlerRuns = 0;
  let activeOverBalls = [];
  let lastCompletedOverBalls = [];
  let isCompleted = false;
  let endReason = null;

  for (const b of innBalls) {
    if (!strikerId && b.strikerId) strikerId = toId(b.strikerId);
    if (!nonStrikerId && b.nonStrikerId) nonStrikerId = toId(b.nonStrikerId);
    if (!bowlerId && b.bowlerId) bowlerId = toId(b.bowlerId);

    const batterEntry = ensureBatter(strikerId, b.strikerName);
    ensureBatter(nonStrikerId, b.nonStrikerName);
    const bowlerEntry = ensureBowler(bowlerId, b.bowlerName);

    const runsOffBat = Number(b.runsOffBat) || 0;
    const extraRuns = Number(b.extraRuns) || 0;
    const ballTotal = runsOffBat + extraRuns;
    const isLegal = b.extraType !== 'wide' && b.extraType !== 'noball';

    totalRuns += ballTotal;
    activeOverRuns += ballTotal;

    if (b.extraType === 'wide') {
      extras.wides += extraRuns;
      extras.total += extraRuns;
    } else if (b.extraType === 'noball') {
      extras.noBalls += extraRuns;
      extras.total += extraRuns;
    } else if (b.extraType === 'bye') {
      extras.byes += extraRuns;
      extras.total += extraRuns;
    } else if (b.extraType === 'legbye') {
      extras.legByes += extraRuns;
      extras.total += extraRuns;
    }

    if (batterEntry) {
      batterEntry.runs += runsOffBat;
      if (b.extraType !== 'wide') {
        batterEntry.balls += 1;
      }
      if (runsOffBat === 4) batterEntry.fours += 1;
      if (runsOffBat === 6) batterEntry.sixes += 1;
    }

    let bowlerConceded = runsOffBat;
    if (b.extraType === 'wide') {
      bowlerConceded += extraRuns;
      if (bowlerEntry) bowlerEntry.wides += 1;
    } else if (b.extraType === 'noball') {
      bowlerConceded += extraRuns;
      if (bowlerEntry) bowlerEntry.noBalls += 1;
    }

    if (bowlerEntry) {
      bowlerEntry.runs += bowlerConceded;
      if (isLegal) bowlerEntry.legalBalls += 1;
    }

    activeOverBowlerRuns += bowlerConceded;
    activeOverBalls.push(b);

    if (isLegal) legalBalls += 1;

    if (activePartnership) {
      activePartnership.runs += ballTotal;
      if (b.extraType !== 'wide') activePartnership.balls += 1;
    }

    // Strike rotation on odd runs
    let runsForRotation = 0;
    if (b.extraType === 'wide') {
      runsForRotation = Math.max(0, extraRuns - 1);
    } else if (b.extraType === 'bye' || b.extraType === 'legbye') {
      runsForRotation = extraRuns;
    } else {
      runsForRotation = runsOffBat;
    }
    if (runsForRotation % 2 === 1 && strikerId && nonStrikerId) {
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
    }

    // Wicket handling
    if (b.wicket && b.wicket.type) {
      wickets += 1;
      const dismissedId = toId(b.wicket.dismissedPlayerId) || toId(b.strikerId);
      const dismissedEntry = ensureBatter(dismissedId, b.wicket.dismissedPlayerName);
      if (dismissedEntry) {
        dismissedEntry.isOut = true;
        dismissedEntry.dismissalText = formatDismissalText(
          { ...b.wicket, bowlerId },
          playerMap,
          bowlerEntry?.name || b.bowlerName
        );
      }
      if (bowlerEntry && b.wicket.type !== 'runout') {
        bowlerEntry.wickets += 1;
      }

      fallOfWickets.push({
        wicketNumber: wickets,
        score: totalRuns,
        overText: formatOvers(legalBalls),
        playerId: dismissedId,
        playerName: dismissedEntry?.name || 'Batter',
        dismissalText: dismissedEntry?.dismissalText || 'out',
      });

      if (activePartnership) {
        activePartnership.isUnbroken = false;
        partnerships.push(activePartnership);
        activePartnership = null;
      }

      const nextBatId = toId(b.nextBatterId);
      if (dismissedId === strikerId) {
        strikerId = nextBatId;
      } else if (dismissedId === nonStrikerId) {
        nonStrikerId = nextBatId;
      }
      if (nextBatId) ensureBatter(nextBatId);
    }

    if (target !== null && totalRuns >= target) {
      isCompleted = true;
      endReason = 'target_chased';
    } else if (wickets >= maxWickets) {
      isCompleted = true;
      endReason = 'all_out';
    } else if (legalBalls >= maxLegalBalls) {
      isCompleted = true;
      endReason = 'overs_finished';
    }

    if (!isCompleted && !activePartnership && strikerId && nonStrikerId) {
      activePartnership = {
        batter1Id: strikerId,
        batter2Id: nonStrikerId,
        batter1Name: playerMap.get(strikerId)?.name || 'Batter',
        batter2Name: playerMap.get(nonStrikerId)?.name || 'Batter',
        runs: 0,
        balls: 0,
        isUnbroken: true,
      };
    }

    const completedOverNow = isLegal && legalBalls > 0 && legalBalls % 6 === 0;
    if (completedOverNow) {
      if (bowlerEntry && activeOverBowlerRuns === 0) {
        bowlerEntry.maidens += 1;
      }
      overSummaries.push({
        overNumber: Math.floor(legalBalls / 6),
        runs: activeOverRuns,
        cumulativeRuns: totalRuns,
      });
      lastCompletedOverBalls = activeOverBalls;
      activeOverBalls = [];
      activeOverRuns = 0;
      activeOverBowlerRuns = 0;
      lastCompletedOverBowlerId = bowlerId;

      if (!isCompleted) {
        const tmp = strikerId;
        strikerId = nonStrikerId;
        nonStrikerId = tmp;
        bowlerId = toId(b.nextBowlerId);
        if (bowlerId) ensureBowler(bowlerId);
      }
    }
  }

  // Include in-progress partial over for Manhattan/Worm charts
  if (activeOverBalls.length > 0 && (legalBalls % 6 !== 0 || activeOverRuns > 0)) {
    overSummaries.push({
      overNumber: Math.floor(legalBalls / 6) + 1,
      runs: activeOverRuns,
      cumulativeRuns: totalRuns,
      inProgress: true,
    });
  }

  if (activePartnership) {
    partnerships.push(activePartnership);
  }

  const battingCard = battingOrder.map((id) => {
    const bat = battingMap.get(id);
    return {
      ...bat,
      strikeRate: bat.balls > 0 ? ((bat.runs / bat.balls) * 100).toFixed(1) : '0.0',
    };
  });

  const battedIds = new Set(battingOrder);
  const didNotBat = battingSquad.filter((p) => !battedIds.has(p.id));

  const bowlingCard = bowlingOrder.map((id) => {
    const bw = bowlingMap.get(id);
    return {
      ...bw,
      oversText: formatOvers(bw.legalBalls),
      economy: formatRunRate(bw.runs, bw.legalBalls),
    };
  });

  const currentOverBalls = (activeOverBalls.length > 0 ? activeOverBalls : lastCompletedOverBalls).map(
    (b) => ({
      id: toId(b._id || b.id) || `seq_${b.sequence}`,
      sequence: b.sequence,
      label: formatDeliveryChip(b),
      isWicket: Boolean(b.wicket?.type),
      isFour: b.extraType !== 'bye' && b.extraType !== 'legbye' && b.runsOffBat === 4,
      isSix: b.extraType !== 'bye' && b.extraType !== 'legbye' && b.runsOffBat === 6,
      isExtra: b.extraType !== 'none',
    })
  );

  const needsOpeners = !config || !config.strikerId || !config.nonStrikerId || !config.bowlerId;
  const needsNextBatter = !isCompleted && !needsOpeners && (!strikerId || !nonStrikerId);
  const needsNextBowler = !isCompleted && !needsOpeners && !bowlerId;

  return {
    inningsNumber,
    battingTeamKey,
    bowlingTeamKey,
    battingTeamName,
    bowlingTeamName,
    totalRuns,
    wickets,
    maxWickets,
    legalBalls,
    maxLegalBalls,
    oversText: formatOvers(legalBalls),
    runRate: formatRunRate(totalRuns, legalBalls),
    extras,
    battingCard,
    didNotBat,
    bowlingCard,
    fallOfWickets,
    partnerships,
    activePartnership: activePartnership || null,
    currentOverBalls,
    overSummaries,
    strikerId,
    nonStrikerId,
    bowlerId,
    lastCompletedOverBowlerId,
    needsOpeners,
    needsNextBatter,
    needsNextBowler,
    isCompleted,
    endReason,
    ballCount: innBalls.length,
  };
}

export function computeMatchState(match, balls = []) {
  const inn1 = computeInningsState(match, 1, balls, null);
  const target = inn1.isCompleted ? inn1.totalRuns + 1 : null;
  const inn2 = computeInningsState(match, 2, balls, target);

  const currentInningsNumber = inn1.isCompleted ? 2 : 1;
  const innings = [inn1, inn2];
  const currentInnings = innings[currentInningsNumber - 1];

  let chase = null;
  if (inn1.isCompleted) {
    const runsNeeded = Math.max(0, target - inn2.totalRuns);
    const ballsLeft = Math.max(0, inn2.maxLegalBalls - inn2.legalBalls);
    const requiredRunRate = ballsLeft > 0 ? (runsNeeded / (ballsLeft / 6)).toFixed(2) : '0.00';
    chase = {
      target,
      runsNeeded,
      ballsLeft,
      requiredRunRate,
    };
  }

  const isMatchCompleted = inn1.isCompleted && inn2.isCompleted;
  let result = null;
  if (isMatchCompleted) {
    if (inn2.totalRuns >= target) {
      const wicketsLeft = inn2.maxWickets - inn2.wickets;
      result = {
        winnerTeamKey: inn2.battingTeamKey,
        winnerName: inn2.battingTeamName,
        marginType: 'wickets',
        marginValue: wicketsLeft,
        summaryText: `${inn2.battingTeamName} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`,
      };
    } else if (inn2.totalRuns === inn1.totalRuns) {
      result = {
        winnerTeamKey: null,
        winnerName: null,
        marginType: 'tie',
        marginValue: 0,
        summaryText: 'Match Tied!',
      };
    } else {
      const runsMargin = inn1.totalRuns - inn2.totalRuns;
      result = {
        winnerTeamKey: inn1.battingTeamKey,
        winnerName: inn1.battingTeamName,
        marginType: 'runs',
        marginValue: runsMargin,
        summaryText: `${inn1.battingTeamName} won by ${runsMargin} run${runsMargin === 1 ? '' : 's'}`,
      };
    }
  }

  return {
    innings,
    currentInningsNumber,
    currentInnings,
    chase,
    isMatchCompleted,
    result,
  };
}

export function getAvailableBatters(match, balls, inningsNumber) {
  const state = computeMatchState(match, balls);
  const inn = state.innings[inningsNumber - 1];
  const squad = match.teams?.[inn.battingTeamKey] || [];
  const usedIds = new Set(inn.battingCard.map((b) => b.playerId));
  if (inn.strikerId) usedIds.add(inn.strikerId);
  if (inn.nonStrikerId) usedIds.add(inn.nonStrikerId);
  return squad
    .map((p) => ({ id: toId(p.id || p._id), name: p.name }))
    .filter((p) => !usedIds.has(p.id));
}

export function getEligibleBowlers(match, balls, inningsNumber) {
  const state = computeMatchState(match, balls);
  const inn = state.innings[inningsNumber - 1];
  const squad = match.teams?.[inn.bowlingTeamKey] || [];
  const maxLegalBalls = match.settings.maxOversPerBowler * 6;
  const ballsMap = new Map(inn.bowlingCard.map((bw) => [bw.playerId, bw.legalBalls]));

  return squad
    .map((p) => ({ id: toId(p.id || p._id), name: p.name }))
    .filter((p) => {
      const bowled = ballsMap.get(p.id) || 0;
      if (bowled >= maxLegalBalls) return false;
      if (inn.lastCompletedOverBowlerId && p.id === inn.lastCompletedOverBowlerId) return false;
      return true;
    });
}

export function validateOpenersSelection(match, inningsNumber, { strikerId, nonStrikerId, bowlerId }) {
  if (!strikerId || !nonStrikerId || !bowlerId) {
    return { valid: false, error: 'Select opening striker, non-striker, and bowler.' };
  }
  if (toId(strikerId) === toId(nonStrikerId)) {
    return { valid: false, error: 'Opening batters must be two different players.' };
  }
  const { battingTeamKey, bowlingTeamKey } = getTeamKeysForInnings(match, inningsNumber);
  const batIds = new Set((match.teams?.[battingTeamKey] || []).map((p) => toId(p.id || p._id)));
  const bowlIds = new Set((match.teams?.[bowlingTeamKey] || []).map((p) => toId(p.id || p._id)));

  if (!batIds.has(toId(strikerId)) || !batIds.has(toId(nonStrikerId))) {
    return { valid: false, error: 'Opening batters must belong to the batting team.' };
  }
  if (!bowlIds.has(toId(bowlerId))) {
    return { valid: false, error: 'Opening bowler must belong to the bowling team.' };
  }
  return { valid: true };
}

export function validateAndBuildBall(match, existingBalls, input) {
  const state = computeMatchState(match, existingBalls);
  if (state.isMatchCompleted) {
    return { valid: false, error: 'Match is already completed.' };
  }
  const inn = state.currentInnings;
  if (inn.needsOpeners) {
    return { valid: false, error: 'Select opening batters and bowler first.' };
  }
  if (inn.needsNextBatter) {
    return { valid: false, error: 'Select the next batter before bowling.' };
  }
  if (inn.needsNextBowler) {
    return { valid: false, error: 'Select the next bowler before bowling.' };
  }

  const extraType = input.extraType || 'none';
  if (!['none', 'wide', 'noball', 'bye', 'legbye'].includes(extraType)) {
    return { valid: false, error: 'Invalid extra type.' };
  }

  const runsOffBat = Number(input.runsOffBat ?? 0);
  const extraRuns = Number(
    input.extraRuns ?? (extraType === 'wide' || extraType === 'noball' || extraType === 'bye' || extraType === 'legbye' ? 1 : 0)
  );

  if (!Number.isInteger(runsOffBat) || runsOffBat < 0 || runsOffBat > 6) {
    return { valid: false, error: 'Runs off bat must be between 0 and 6.' };
  }
  if (!Number.isInteger(extraRuns) || extraRuns < 0 || extraRuns > 7) {
    return { valid: false, error: 'Extra runs must be between 0 and 7.' };
  }

  if (extraType === 'wide') {
    if (runsOffBat !== 0) return { valid: false, error: 'Batters cannot score off the bat on a wide.' };
    if (extraRuns < 1) return { valid: false, error: 'Wide must add at least 1 run.' };
  } else if (extraType === 'noball') {
    if (extraRuns < 1) return { valid: false, error: 'No ball must add at least 1 run.' };
  } else if (extraType === 'bye' || extraType === 'legbye') {
    if (runsOffBat !== 0) return { valid: false, error: 'Byes and leg byes do not credit batter runs.' };
    if (extraRuns < 1) return { valid: false, error: 'Bye or leg bye must add at least 1 run.' };
  } else if (extraRuns !== 0) {
    return { valid: false, error: 'Normal deliveries cannot include extra runs.' };
  }

  const maxLegalBalls = match.settings.maxOversPerBowler * 6;
  const bowlerEntry = inn.bowlingCard.find((bw) => bw.playerId === inn.bowlerId);
  if (bowlerEntry && bowlerEntry.legalBalls >= maxLegalBalls) {
    return { valid: false, error: 'Current bowler has reached max overs.' };
  }
  if (inn.lastCompletedOverBowlerId && inn.bowlerId === inn.lastCompletedOverBowlerId) {
    return { valid: false, error: 'A bowler cannot bowl two consecutive overs.' };
  }

  const playerMap = buildPlayerMap(match);
  let wicket = null;

  if (input.wicket && input.wicket.type) {
    const wType = input.wicket.type;
    if (!WICKET_TYPES.includes(wType)) {
      return { valid: false, error: 'Invalid wicket type.' };
    }
    if (extraType === 'noball' && wType !== 'runout') {
      return { valid: false, error: 'On a no ball, only Run out is allowed.' };
    }
    if (extraType === 'wide' && !['runout', 'stumped', 'hitwicket'].includes(wType)) {
      return { valid: false, error: 'That dismissal cannot occur on a wide.' };
    }

    const dismissedId = toId(input.wicket.dismissedPlayerId) || inn.strikerId;
    if (dismissedId !== inn.strikerId && dismissedId !== inn.nonStrikerId) {
      return { valid: false, error: 'Dismissed batter must be at the crease.' };
    }
    if (wType !== 'runout' && dismissedId !== inn.strikerId) {
      return { valid: false, error: 'Only the striker can be dismissed on that wicket type.' };
    }

    const fielderId = toId(input.wicket.fielderId);
    if (fielderId) {
      const f = playerMap.get(fielderId);
      if (!f || f.teamKey !== inn.bowlingTeamKey) {
        return { valid: false, error: 'Fielder must belong to the bowling team.' };
      }
    }

    wicket = {
      type: wType,
      dismissedPlayerId: dismissedId,
      dismissedPlayerName: playerMap.get(dismissedId)?.name || 'Batter',
      fielderId: fielderId || null,
      fielderName: fielderId ? playerMap.get(fielderId)?.name || null : null,
    };
  }

  const striker = playerMap.get(inn.strikerId);
  const nonStriker = playerMap.get(inn.nonStrikerId);
  const bowler = playerMap.get(inn.bowlerId);
  const lastSeq = existingBalls.length > 0 ? existingBalls[existingBalls.length - 1].sequence : 0;

  const prevBatterEntry = inn.battingCard.find((b) => b.playerId === inn.strikerId);
  const prevRuns = prevBatterEntry ? prevBatterEntry.runs : 0;
  const newRuns = prevRuns + runsOffBat;

  // Check hat-trick: 3 consecutive bowler-credited wickets by this same bowler in this innings
  const isBowlerWicket = Boolean(wicket && wicket.type !== 'runout');
  let isHatTrick = false;
  if (isBowlerWicket) {
    const bowlerLegalBalls = (existingBalls || []).filter(
      (b) => b.innings === state.currentInningsNumber && toId(b.bowlerId) === inn.bowlerId && b.isLegal
    );
    if (bowlerLegalBalls.length >= 2) {
      const lastTwo = bowlerLegalBalls.slice(-2);
      isHatTrick = lastTwo.every((b) => b.wicket?.type && b.wicket.type !== 'runout');
    }
  }

  const ball = {
    match: match._id || match.id,
    innings: state.currentInningsNumber,
    sequence: lastSeq + 1,
    over: Math.floor(inn.legalBalls / 6),
    ballInOver: (inn.legalBalls % 6) + 1,
    battingTeamKey: inn.battingTeamKey,
    bowlingTeamKey: inn.bowlingTeamKey,
    strikerId: inn.strikerId,
    strikerName: striker?.name || 'Batter',
    nonStrikerId: inn.nonStrikerId,
    nonStrikerName: nonStriker?.name || 'Batter',
    bowlerId: inn.bowlerId,
    bowlerName: bowler?.name || 'Bowler',
    runsOffBat,
    extraType,
    extraRuns,
    isLegal: extraType !== 'wide' && extraType !== 'noball',
    wicket,
    nextBatterId: null,
    nextBowlerId: null,
    timestamp: new Date(),
  };

  let celebration = null;
  if (wicket) {
    celebration = {
      type: 'wicket',
      wicketType: wicket.type,
      label: WICKET_LABELS[wicket.type] || 'Wicket',
      playerName: wicket.dismissedPlayerName,
      hatTrick: isHatTrick,
    };
  } else if (extraType !== 'bye' && extraType !== 'legbye' && runsOffBat === 6) {
    celebration = {
      type: 'six',
      playerName: ball.strikerName,
      milestone: prevRuns < 100 && newRuns >= 100 ? 100 : prevRuns < 50 && newRuns >= 50 ? 50 : null,
    };
  } else if (extraType !== 'bye' && extraType !== 'legbye' && runsOffBat === 4) {
    celebration = {
      type: 'four',
      playerName: ball.strikerName,
      milestone: prevRuns < 100 && newRuns >= 100 ? 100 : prevRuns < 50 && newRuns >= 50 ? 50 : null,
    };
  } else if (prevRuns < 100 && newRuns >= 100) {
    celebration = { type: 'milestone', milestone: 100, playerName: ball.strikerName };
  } else if (prevRuns < 50 && newRuns >= 50) {
    celebration = { type: 'milestone', milestone: 50, playerName: ball.strikerName };
  }

  return { valid: true, ball, celebration };
}
