import { useState } from 'react';

const OVERS_PRESETS = [2, 5, 10, 20];

function defaultMaxBowler(overs) {
  const n = Number(overs);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.ceil(n / 5);
}

export default function MatchSettingsForm({
  initialValues,
  minPlayersAllowed = 2,
  submitLabel = 'Create Match',
  onSubmit,
  onCancel,
}) {
  const [teamAName, setTeamAName] = useState(initialValues?.teamAName ?? 'Team A');
  const [teamBName, setTeamBName] = useState(initialValues?.teamBName ?? 'Team B');
  const [venue, setVenue] = useState(initialValues?.venue ?? '');
  const [oversPerInnings, setOversPerInnings] = useState(
    initialValues?.oversPerInnings ?? 10
  );
  const [playersPerTeam, setPlayersPerTeam] = useState(
    initialValues?.playersPerTeam ?? 11
  );
  const [maxOversPerBowler, setMaxOversPerBowler] = useState(
    initialValues?.maxOversPerBowler ?? defaultMaxBowler(initialValues?.oversPerInnings ?? 10)
  );
  const [manualMaxBowler, setManualMaxBowler] = useState(Boolean(initialValues));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleOversChange(rawVal) {
    const val = rawVal === '' ? '' : Number(rawVal);
    setOversPerInnings(val);
    if (!manualMaxBowler && Number.isInteger(val) && val >= 1 && val <= 50) {
      setMaxOversPerBowler(defaultMaxBowler(val));
    }
  }

  function selectPreset(preset) {
    setOversPerInnings(preset);
    if (!manualMaxBowler) {
      setMaxOversPerBowler(defaultMaxBowler(preset));
    }
  }

  function validateClient() {
    const a = teamAName.replace(/\s+/g, ' ').trim();
    const b = teamBName.replace(/\s+/g, ' ').trim();
    const v = venue.replace(/\s+/g, ' ').trim();
    const ov = Number(oversPerInnings);
    const pl = Number(playersPerTeam);
    const mb = Number(maxOversPerBowler);

    if (!a || a.length > 32) return 'Team A name is required (1 to 32 characters).';
    if (!b || b.length > 32) return 'Team B name is required (1 to 32 characters).';
    if (a.toLowerCase() === b.toLowerCase()) return 'Team A and Team B names must be different.';
    if (v.length < 2 || v.length > 60) return 'Venue (ground name) must be 2 to 60 characters.';
    if (!Number.isInteger(ov) || ov < 1 || ov > 50) {
      return 'Overs per innings must be a whole number from 1 to 50.';
    }
    if (!Number.isInteger(pl) || pl < 2 || pl > 11) {
      return 'Players per team must be a whole number from 2 to 11.';
    }
    if (pl < minPlayersAllowed) {
      return `Players per team cannot be less than ${minPlayersAllowed} (already joined).`;
    }
    if (!Number.isInteger(mb) || mb < 1 || mb > ov) {
      return 'Max overs per bowler must be between 1 and total overs per innings.';
    }
    if (mb * pl < ov) {
      return `Max overs per bowler (${mb}) × players per team (${pl}) must be at least ${ov} overs so the innings can finish.`;
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const msg = validateClient();
    if (msg) {
      setError(msg);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        teamAName: teamAName.replace(/\s+/g, ' ').trim(),
        teamBName: teamBName.replace(/\s+/g, ' ').trim(),
        venue: venue.replace(/\s+/g, ' ').trim(),
        oversPerInnings: Number(oversPerInnings),
        playersPerTeam: Number(playersPerTeam),
        maxOversPerBowler: Number(maxOversPerBowler),
      });
    } catch (err) {
      setError(err.message || 'Could not save match settings.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit} noValidate>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="ms-team-a">Team A Name</label>
          <input
            id="ms-team-a"
            type="text"
            className="input"
            maxLength={32}
            value={teamAName}
            onChange={(e) => setTeamAName(e.target.value)}
            placeholder="e.g. Strikers"
          />
        </div>

        <div className="field">
          <label htmlFor="ms-team-b">Team B Name</label>
          <input
            id="ms-team-b"
            type="text"
            className="input"
            maxLength={32}
            value={teamBName}
            onChange={(e) => setTeamBName(e.target.value)}
            placeholder="e.g. Royals"
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="ms-venue">Venue (Ground Name)</label>
        <input
          id="ms-venue"
          type="text"
          className="input"
          maxLength={60}
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="e.g. Central Oval Ground"
        />
      </div>

      <div className="field">
        <label htmlFor="ms-overs">Overs per Innings (1–50)</label>
        <div className="chip-row" role="group" aria-label="Quick overs presets">
          {OVERS_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`chip-btn ${Number(oversPerInnings) === p ? 'active' : ''}`}
              onClick={() => selectPreset(p)}
            >
              {p} Overs
            </button>
          ))}
        </div>
        <input
          id="ms-overs"
          type="number"
          min={1}
          max={50}
          step={1}
          className="input"
          value={oversPerInnings}
          onChange={(e) => handleOversChange(e.target.value)}
        />
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="ms-players">Players per Team (2–11)</label>
          <input
            id="ms-players"
            type="number"
            min={Math.max(2, minPlayersAllowed)}
            max={11}
            step={1}
            className="input"
            value={playersPerTeam}
            onChange={(e) => setPlayersPerTeam(e.target.value === '' ? '' : Number(e.target.value))}
          />
        </div>

        <div className="field">
          <label htmlFor="ms-max-bowler">Max Overs per Bowler</label>
          <input
            id="ms-max-bowler"
            type="number"
            min={1}
            max={50}
            step={1}
            className="input"
            value={maxOversPerBowler}
            onChange={(e) => {
              setManualMaxBowler(true);
              setMaxOversPerBowler(e.target.value === '' ? '' : Number(e.target.value));
            }}
          />
          <span className="card-subtitle" style={{ fontSize: '0.78rem' }}>
            Default: total overs ÷ 5 rounded up.
          </span>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: '1 1 180px' }}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-outline" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
