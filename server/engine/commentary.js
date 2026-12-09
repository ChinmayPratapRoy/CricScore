import { formatOvers, WICKET_LABELS } from './cricketEngine.js';

export function buildBallCommentary(balls = []) {
  return [...balls]
    .sort((a, b) => b.sequence - a.sequence)
    .map((b) => {
      const overLabel = `${b.over}.${b.ballInOver}`;
      const header = `${b.bowlerName} to ${b.strikerName}`;
      let detail = '';

      if (b.wicket?.type) {
        const wLabel = WICKET_LABELS[b.wicket.type] || 'OUT';
        const fielder = b.wicket.fielderName ? ` by ${b.wicket.fielderName}` : '';
        detail = `OUT! ${wLabel}${fielder} — ${b.wicket.dismissedPlayerName} departs.`;
      } else if (b.extraType === 'wide') {
        const extra = Math.max(0, (b.extraRuns || 1) - 1);
        detail = extra > 0 ? `Wide ball plus ${extra} run${extra > 1 ? 's' : ''}.` : 'Wide ball, 1 extra run.';
      } else if (b.extraType === 'noball') {
        detail =
          b.runsOffBat > 0
            ? `No ball! Plus ${b.runsOffBat} run${b.runsOffBat > 1 ? 's' : ''} off the bat.`
            : 'No ball! 1 penalty run.';
      } else if (b.extraType === 'bye') {
        detail = `${b.extraRuns} bye${b.extraRuns > 1 ? 's' : ''} taken.`;
      } else if (b.extraType === 'legbye') {
        detail = `${b.extraRuns} leg bye${b.extraRuns > 1 ? 's' : ''} off the pads.`;
      } else if (b.runsOffBat === 6) {
        detail = 'SIX! Launched cleanly over the boundary!';
      } else if (b.runsOffBat === 4) {
        detail = 'FOUR! Cracked through the field to the rope.';
      } else if (b.runsOffBat === 0) {
        detail = 'Dot ball, solid defense.';
      } else {
        detail = `${b.runsOffBat} run${b.runsOffBat > 1 ? 's' : ''} taken.`;
      }

      return {
        id: b.id || b._id?.toString() || `c_${b.sequence}`,
        innings: b.innings,
        sequence: b.sequence,
        overLabel,
        text: `Inn ${b.innings} (${overLabel}) — ${header}: ${detail}`,
        isWicket: Boolean(b.wicket?.type),
        isFour: b.extraType !== 'bye' && b.extraType !== 'legbye' && b.runsOffBat === 4,
        isSix: b.extraType !== 'bye' && b.extraType !== 'legbye' && b.runsOffBat === 6,
        oversContext: formatOvers(b.over * 6 + b.ballInOver),
      };
    });
}
