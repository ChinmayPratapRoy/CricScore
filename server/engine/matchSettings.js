export function defaultMaxOversPerBowler(oversPerInnings) {
  const n = Number(oversPerInnings);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.ceil(n / 5);
}

export function validateMatchSettings(input, options = {}) {
  const errors = [];
  const teamAName = String(input?.teamAName ?? '').replace(/\s+/g, ' ').trim();
  const teamBName = String(input?.teamBName ?? '').replace(/\s+/g, ' ').trim();
  const venue = String(input?.venue ?? '').replace(/\s+/g, ' ').trim();
  const oversPerInnings = Number(input?.oversPerInnings);
  const playersPerTeam = Number(input?.playersPerTeam);
  const maxOversPerBowler = Number(input?.maxOversPerBowler);

  if (!teamAName || teamAName.length > 32) {
    errors.push('Team A name is required (1 to 32 characters).');
  }
  if (!teamBName || teamBName.length > 32) {
    errors.push('Team B name is required (1 to 32 characters).');
  }
  if (teamAName && teamBName && teamAName.toLowerCase() === teamBName.toLowerCase()) {
    errors.push('Team A and Team B names must be different.');
  }
  if (venue.length < 2 || venue.length > 60) {
    errors.push('Venue (ground name) must be 2 to 60 characters.');
  }
  if (!Number.isInteger(oversPerInnings) || oversPerInnings < 1 || oversPerInnings > 50) {
    errors.push('Overs per innings must be a whole number between 1 and 50.');
  }
  if (!Number.isInteger(playersPerTeam) || playersPerTeam < 2 || playersPerTeam > 11) {
    errors.push('Players per team must be a whole number between 2 and 11.');
  }
  if (
    !Number.isInteger(maxOversPerBowler) ||
    maxOversPerBowler < 1 ||
    (Number.isInteger(oversPerInnings) && maxOversPerBowler > oversPerInnings)
  ) {
    errors.push('Max overs per bowler must be between 1 and total overs per innings.');
  }
  if (
    Number.isInteger(maxOversPerBowler) &&
    Number.isInteger(playersPerTeam) &&
    Number.isInteger(oversPerInnings) &&
    maxOversPerBowler * playersPerTeam < oversPerInnings
  ) {
    errors.push(
      `Max overs per bowler (${maxOversPerBowler}) × players per team (${playersPerTeam}) must be at least ${oversPerInnings} so the innings can be completed.`
    );
  }

  const minPlayersAllowed = Number(options.minPlayersAllowed || 0);
  if (Number.isInteger(playersPerTeam) && playersPerTeam < minPlayersAllowed) {
    errors.push(
      `Players per team cannot be reduced below ${minPlayersAllowed} because players have already joined.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      teamAName,
      teamBName,
      venue,
      oversPerInnings,
      playersPerTeam,
      maxOversPerBowler,
    },
  };
}
