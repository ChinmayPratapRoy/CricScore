export function computeManOfTheMatch(match, balls = [], state) {
  if (!state?.isMatchCompleted) return null;

  const pointsMap = new Map();
  const ensurePlayer = (id, name, teamName) => {
    if (!id) return null;
    if (!pointsMap.has(id)) {
      pointsMap.set(id, {
        playerId: id,
        playerName: name,
        teamName,
        points: 0,
        runs: 0,
        balls: 0,
        wickets: 0,
        catchesOrFielding: 0,
      });
    }
    return pointsMap.get(id);
  };

  for (const inn of state.innings) {
    for (const bat of inn.battingCard) {
      const p = ensurePlayer(bat.playerId, bat.name, inn.battingTeamName);
      if (!p) continue;
      p.runs += bat.runs;
      p.balls += bat.balls;
      p.points += bat.runs; // 1 pt per run
      p.points += bat.fours * 2 + bat.sixes * 4;
      if (bat.balls >= 6 && Number(bat.strikeRate) >= 150) {
        p.points += 10;
      }
    }

    for (const bw of inn.bowlingCard) {
      const p = ensurePlayer(bw.playerId, bw.name, inn.bowlingTeamName);
      if (!p) continue;
      p.wickets += bw.wickets;
      p.points += bw.wickets * 25;
      p.points += bw.maidens * 10;
      if (bw.legalBalls >= 6 && Number(bw.economy) <= 6) {
        p.points += 10;
      }
    }
  }

  for (const b of balls) {
    if (b.wicket?.fielderId) {
      const fId = b.wicket.fielderId.toString();
      const teamName = b.bowlingTeamKey === 'A' ? match.settings.teamAName : match.settings.teamBName;
      const p = ensurePlayer(fId, b.wicket.fielderName || 'Fielder', teamName);
      if (p) {
        p.catchesOrFielding += 1;
        p.points += 10;
      }
    }
  }

  const ranked = Array.from(pointsMap.values()).sort((a, b) => b.points - a.points);
  if (ranked.length === 0) return null;
  const top = ranked[0];
  const highlights = [];
  if (top.runs > 0) highlights.push(`${top.runs} (${top.balls})`);
  if (top.wickets > 0) highlights.push(`${top.wickets} wkt${top.wickets > 1 ? 's' : ''}`);
  if (top.catchesOrFielding > 0) highlights.push(`${top.catchesOrFielding} dismissal${top.catchesOrFielding > 1 ? 's' : ''}`);

  return {
    playerId: top.playerId,
    playerName: top.playerName,
    teamName: top.teamName,
    points: top.points,
    summary: highlights.join(' • ') || `${top.points} pts`,
  };
}
