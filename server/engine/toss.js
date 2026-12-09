import crypto from 'node:crypto';

export function flipCoin(randomIntFn = crypto.randomInt) {
  return randomIntFn(0, 2) === 0 ? 'heads' : 'tails';
}

export function resolveToss({ calledByTeam, call }, randomIntFn = crypto.randomInt) {
  if (calledByTeam !== 'A' && calledByTeam !== 'B') {
    throw new Error('calledByTeam must be A or B.');
  }
  if (call !== 'heads' && call !== 'tails') {
    throw new Error('call must be heads or tails.');
  }
  const result = flipCoin(randomIntFn);
  const winnerTeam = result === call ? calledByTeam : calledByTeam === 'A' ? 'B' : 'A';
  return {
    calledByTeam,
    call,
    result,
    winnerTeam,
  };
}

export function getFirstBattingTeam(toss) {
  if (!toss || !toss.winnerTeam || !toss.decision) return null;
  if (toss.winnerTeam === 'A') {
    return toss.decision === 'bat' ? 'A' : 'B';
  }
  return toss.decision === 'bat' ? 'B' : 'A';
}
