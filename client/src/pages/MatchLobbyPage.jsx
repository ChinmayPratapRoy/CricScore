import { useCallback, useEffect, useState } from 'react';
import {
  addPlayerManually,
  fetchMatchByCode,
  joinMatchByLink,
  movePlayerTeam,
  removePlayerFromMatch,
  updateMatchSettings,
} from '../api/matches.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { useMatchSocket } from '../hooks/useSocket.js';
import MatchSettingsForm from '../components/MatchSettingsForm.jsx';
import MatchShareBox from '../components/MatchShareBox.jsx';

const DEFAULT_ROLE_SPEC = {
  role: 'batter',
  battingStyle: 'right-hand',
  bowlingArm: 'right-arm',
  bowlingStyle: 'medium',
};

function formatPlayerRoleSummary(p) {
  const hand = p.battingStyle === 'left-hand' ? 'Left-handed' : 'Right-handed';
  const arm = p.bowlingArm === 'left-arm' ? 'Left-arm' : 'Right-arm';
  if (p.role === 'batter') return `Batsman • ${hand}`;
  if (p.role === 'bowler') return `Bowler • ${arm} ${p.bowlingStyle || 'medium'}`;
  return `All-rounder • ${hand} • ${arm} ${p.bowlingStyle || 'medium'}`;
}

function PlayerRoleFields({ idPrefix, spec, disabled, onChange }) {
  const showBat = spec.role === 'batter' || spec.role === 'all-rounder';
  const showBowl = spec.role === 'bowler' || spec.role === 'all-rounder';

  return (
    <div className="player-role-sub">
      <div className="chip-row" role="group" aria-label="Player role">
        {[
          { id: 'batter', label: 'Batsman' },
          { id: 'bowler', label: 'Bowler' },
          { id: 'all-rounder', label: 'All-rounder' },
        ].map((r) => (
          <button
            key={r.id}
            type="button"
            disabled={disabled}
            className={`chip-btn chip-btn-sm ${spec.role === r.id ? 'active' : ''}`}
            onClick={() => onChange({ ...spec, role: r.id })}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="player-role-selects">
        {showBat && (
          <select
            id={`${idPrefix}-bat-style`}
            aria-label="Batting style"
            className="select"
            disabled={disabled}
            value={spec.battingStyle}
            onChange={(e) => onChange({ ...spec, battingStyle: e.target.value })}
          >
            <option value="right-hand">Right-handed</option>
            <option value="left-hand">Left-handed</option>
          </select>
        )}
        {showBowl && (
          <>
            <select
              id={`${idPrefix}-bowl-arm`}
              aria-label="Bowling arm"
              className="select"
              disabled={disabled}
              value={spec.bowlingArm}
              onChange={(e) => onChange({ ...spec, bowlingArm: e.target.value })}
            >
              <option value="right-arm">Right-arm</option>
              <option value="left-arm">Left-arm</option>
            </select>
            <select
              id={`${idPrefix}-bowl-style`}
              aria-label="Bowling style"
              className="select"
              disabled={disabled}
              value={spec.bowlingStyle}
              onChange={(e) => onChange({ ...spec, bowlingStyle: e.target.value })}
            >
              <option value="fast">Fast</option>
              <option value="medium">Medium</option>
              <option value="off-spin">Off-spin</option>
              <option value="leg-spin">Leg-spin</option>
              <option value="orthodox">Left-arm orthodox</option>
              <option value="chinaman">Chinaman</option>
            </select>
          </>
        )}
      </div>
    </div>
  );
}

export default function MatchLobbyPage({ matchCode, initialEdit = false, keepLobby = false, onOpenToss, onGoToScoring, onBack }) {
  const { user } = useAuth();
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(initialEdit);

  // Join-via-link form state
  const [joinName, setJoinName] = useState('');
  const [joinTeam, setJoinTeam] = useState('A');
  const [joinSpec, setJoinSpec] = useState({ ...DEFAULT_ROLE_SPEC });
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');
  const [joining, setJoining] = useState(false);

  // Scorer manual add state per team
  const [manualNames, setManualNames] = useState({ A: '', B: '' });
  const [manualSpecs, setManualSpecs] = useState({
    A: { ...DEFAULT_ROLE_SPEC },
    B: { ...DEFAULT_ROLE_SPEC },
  });
  const [manualError, setManualError] = useState('');
  const [busyPlayerId, setBusyPlayerId] = useState(null);

  const loadMatch = useCallback(async () => {
    try {
      const res = await fetchMatchByCode(matchCode);
      setMatch(res.match);
      setError('');
    } catch (err) {
      setError(err.message || 'Match not found.');
    } finally {
      setLoading(false);
    }
  }, [matchCode]);

  useEffect(() => {
    setLoading(true);
    loadMatch();
  }, [loadMatch]);

  useMatchSocket(matchCode, {
    onMatchUpdated: (payload) => setMatch(payload?.match || payload),
    onReconnectFetch: loadMatch,
  });

  useEffect(() => {
    if (!keepLobby && match && match.status !== 'setup' && onGoToScoring) {
      onGoToScoring();
    }
  }, [keepLobby, match, onGoToScoring]);

  // Auto-steer join team dropdown when one team is full
  useEffect(() => {
    if (!match) return;
    const maxP = match.settings.playersPerTeam;
    const aFull = match.teams.A.length >= maxP;
    const bFull = match.teams.B.length >= maxP;
    if (joinTeam === 'A' && aFull && !bFull) {
      setJoinTeam('B');
    } else if (joinTeam === 'B' && bFull && !aFull) {
      setJoinTeam('A');
    }
  }, [match, joinTeam]);

  if (loading) {
    return (
      <section className="card">
        <p className="card-subtitle">Loading match {matchCode}…</p>
      </section>
    );
  }

  if (error || !match) {
    return (
      <section className="card stack">
        <h1 className="card-title">Match {matchCode} Not Found</h1>
        <div className="alert-error">{error || 'Unable to load this match.'}</div>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          Back to Home
        </button>
      </section>
    );
  }

  const isScorer = Boolean(user && user.id === match.scorerId);
  const canEdit = isScorer && !match.settingsLocked;
  const maxPlayers = match.settings.playersPerTeam;
  const teamAFull = match.teams.A.length >= maxPlayers;
  const teamBFull = match.teams.B.length >= maxPlayers;
  const bothFull = teamAFull && teamBFull;
  const readyForToss = match.teams.A.length >= 2 && match.teams.B.length >= 2;

  async function handleSaveEdit(payload) {
    const res = await updateMatchSettings(match.matchCode, payload);
    setMatch(res.match);
    setEditing(false);
  }

  async function handleJoinViaLink(e) {
    e.preventDefault();
    setJoinError('');
    setJoinSuccess('');
    const clean = joinName.replace(/\s+/g, ' ').trim();
    if (clean.length < 2 || clean.length > 25) {
      setJoinError('Name must be 2 to 25 characters.');
      return;
    }
    setJoining(true);
    try {
      const res = await joinMatchByLink(match.matchCode, {
        name: clean,
        team: joinTeam,
        role: joinSpec.role,
        battingStyle: joinSpec.battingStyle,
        bowlingArm: joinSpec.bowlingArm,
        bowlingStyle: joinSpec.role === 'batter' ? 'none' : joinSpec.bowlingStyle,
      });
      setMatch(res.match);
      setJoinName('');
      const tName = joinTeam === 'A' ? match.settings.teamAName : match.settings.teamBName;
      setJoinSuccess(`Joined ${tName} as ${clean}!`);
    } catch (err) {
      setJoinError(err.message || 'Could not join match.');
    } finally {
      setJoining(false);
    }
  }

  async function handleManualAdd(e, teamKey) {
    e.preventDefault();
    setManualError('');
    const clean = (manualNames[teamKey] || '').replace(/\s+/g, ' ').trim();
    if (clean.length < 2 || clean.length > 25) {
      setManualError('Player name must be 2 to 25 characters.');
      return;
    }
    const spec = manualSpecs[teamKey] || DEFAULT_ROLE_SPEC;
    try {
      const res = await addPlayerManually(match.matchCode, {
        name: clean,
        team: teamKey,
        role: spec.role,
        battingStyle: spec.battingStyle,
        bowlingArm: spec.bowlingArm,
        bowlingStyle: spec.role === 'batter' ? 'none' : spec.bowlingStyle,
      });
      setMatch(res.match);
      setManualNames((prev) => ({ ...prev, [teamKey]: '' }));
    } catch (err) {
      setManualError(err.message || 'Could not add player.');
    }
  }

  async function handleMovePlayer(playerId) {
    setManualError('');
    setBusyPlayerId(playerId);
    try {
      const res = await movePlayerTeam(match.matchCode, playerId);
      setMatch(res.match);
    } catch (err) {
      setManualError(err.message || 'Could not move player.');
    } finally {
      setBusyPlayerId(null);
    }
  }

  async function handleRemovePlayer(playerId) {
    setManualError('');
    setBusyPlayerId(playerId);
    try {
      const res = await removePlayerFromMatch(match.matchCode, playerId);
      setMatch(res.match);
    } catch (err) {
      setManualError(err.message || 'Could not remove player.');
    } finally {
      setBusyPlayerId(null);
    }
  }

  function renderTeamCard(teamKey) {
    const isTeamA = teamKey === 'A';
    const teamName = isTeamA ? match.settings.teamAName : match.settings.teamBName;
    const players = match.teams[teamKey] || [];
    const otherFull = isTeamA ? teamBFull : teamAFull;
    const thisFull = isTeamA ? teamAFull : teamBFull;

    return (
      <section className={`card stack ${isTeamA ? 'team-card-a' : 'team-card-b'}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <h3 className="card-title">{teamName}</h3>
          <span className={`badge ${isTeamA ? 'badge-green' : 'badge-red'}`}>
            {players.length}/{maxPlayers}
          </span>
        </div>

        {players.length === 0 ? (
          <div className="empty-box">No players added yet.</div>
        ) : (
          <ul className="roster-list">
            {players.map((p) => (
              <li key={p.id} className="player-row">
                <div className="player-row-info">
                  <span className="player-row-name">{p.name}</span>
                  <span className="card-subtitle" style={{ fontSize: '0.75rem', marginTop: 0 }}>
                    {formatPlayerRoleSummary(p)}
                  </span>
                  {p.joinedViaLink && <span className="player-tag-link">joined via link</span>}
                </div>
                {isScorer && match.status === 'setup' && (
                  <div className="player-row-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={otherFull || busyPlayerId === p.id}
                      onClick={() => handleMovePlayer(p.id)}
                      title={`Move to ${isTeamA ? match.settings.teamBName : match.settings.teamAName}`}
                    >
                      Move
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyPlayerId === p.id}
                      onClick={() => handleRemovePlayer(p.id)}
                      aria-label={`Remove ${p.name}`}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {isScorer && match.status === 'setup' && (
          <form className="player-add-stack" onSubmit={(e) => handleManualAdd(e, teamKey)}>
            <div className="player-add-row">
              <label className="sr-only" htmlFor={`manual-add-${teamKey}`}>
                Add player to {teamName}
              </label>
              <input
                id={`manual-add-${teamKey}`}
                type="text"
                className="input"
                maxLength={25}
                disabled={thisFull}
                value={manualNames[teamKey]}
                onChange={(e) =>
                  setManualNames((prev) => ({ ...prev, [teamKey]: e.target.value }))
                }
                placeholder={thisFull ? 'Team is full' : `Add player to ${teamName}…`}
              />
              <button type="submit" className="btn btn-primary" disabled={thisFull}>
                Add
              </button>
            </div>
            <PlayerRoleFields
              idPrefix={`manual-${teamKey}`}
              spec={manualSpecs[teamKey]}
              disabled={thisFull}
              onChange={(nextSpec) =>
                setManualSpecs((prev) => ({ ...prev, [teamKey]: nextSpec }))
              }
            />
          </form>
        )}
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              <span className="badge badge-green">{match.status}</span>
              <span className="badge badge-amber">{isScorer ? 'You are Scorer' : 'Spectator / Player'}</span>
              {match.settingsLocked && <span className="badge badge-red">Settings Locked</span>}
            </div>
            <h1 className="card-title">
              {match.settings.teamAName} vs {match.settings.teamBName}
            </h1>
            <p className="card-subtitle">Ground: {match.venue}</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={onBack}>
            ← Back to Home
          </button>
        </div>

        <MatchShareBox match={match} />
      </section>

      <section className="card stack">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 className="card-title">Match Settings</h2>
            <p className="card-subtitle">
              {match.settingsLocked
                ? 'Settings are locked because the match has started or the first ball was bowled.'
                : 'Editable by the scorer until the first ball is bowled.'}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEditing((prev) => !prev)}
            >
              {editing ? 'Cancel Edit' : 'Edit Match'}
            </button>
          )}
        </div>

        {canEdit && editing ? (
          <MatchSettingsForm
            initialValues={{
              teamAName: match.settings.teamAName,
              teamBName: match.settings.teamBName,
              venue: match.venue,
              oversPerInnings: match.settings.oversPerInnings,
              playersPerTeam: match.settings.playersPerTeam,
              maxOversPerBowler: match.settings.maxOversPerBowler,
            }}
            minPlayersAllowed={Math.max(2, match.teams.A.length, match.teams.B.length)}
            submitLabel="Save Changes"
            onSubmit={handleSaveEdit}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className="settings-summary-grid">
            <div className="summary-tile">
              <span className="summary-label">Overs / Innings</span>
              <strong className="score-num summary-val">{match.settings.oversPerInnings}</strong>
            </div>
            <div className="summary-tile">
              <span className="summary-label">Players / Team</span>
              <strong className="score-num summary-val">{match.settings.playersPerTeam}</strong>
            </div>
            <div className="summary-tile">
              <span className="summary-label">Max Overs / Bowler</span>
              <strong className="score-num summary-val">{match.settings.maxOversPerBowler}</strong>
            </div>
            <div className="summary-tile">
              <span className="summary-label">Venue</span>
              <strong className="summary-val">{match.venue}</strong>
            </div>
          </div>
        )}
      </section>

      {!isScorer && match.status === 'setup' && (
        <section className="card stack">
          <div>
            <h2 className="card-title">Join Match via Link</h2>
            <p className="card-subtitle">
              Enter your name (2–25 characters) and pick a team, or watch live updates below as a spectator.
            </p>
          </div>

          {bothFull ? (
            <div className="alert-info">
              Both teams are full ({maxPlayers}/{maxPlayers}). You can watch live as a read-only spectator.
            </div>
          ) : (
            <form className="form-stack" onSubmit={handleJoinViaLink} noValidate>
              <div className="join-link-form">
                <div className="field">
                  <label htmlFor="join-player-name">Player Name</label>
                  <input
                    id="join-player-name"
                    type="text"
                    className="input"
                    maxLength={25}
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="e.g. Rohit (2–25 chars)"
                  />
                </div>
                <div className="field">
                  <label htmlFor="join-player-team">Team</label>
                  <select
                    id="join-player-team"
                    className="select"
                    value={joinTeam}
                    onChange={(e) => setJoinTeam(e.target.value)}
                  >
                    <option value="A" disabled={teamAFull}>
                      {match.settings.teamAName} ({match.teams.A.length}/{maxPlayers}){teamAFull ? ' — Full' : ''}
                    </option>
                    <option value="B" disabled={teamBFull}>
                      {match.settings.teamBName} ({match.teams.B.length}/{maxPlayers}){teamBFull ? ' — Full' : ''}
                    </option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" disabled={joining}>
                  {joining ? 'Joining…' : 'Join Team'}
                </button>
              </div>
              <PlayerRoleFields
                idPrefix="join-link"
                spec={joinSpec}
                disabled={joining}
                onChange={setJoinSpec}
              />
            </form>
          )}

          {(teamAFull && !teamBFull) && (
            <div className="alert-info">
              {match.settings.teamAName} is full — select {match.settings.teamBName} to join.
            </div>
          )}
          {(teamBFull && !teamAFull) && (
            <div className="alert-info">
              {match.settings.teamBName} is full — select {match.settings.teamAName} to join.
            </div>
          )}
          {joinError && <div className="alert-error" role="alert">{joinError}</div>}
          {joinSuccess && <div className="badge badge-green" role="status">{joinSuccess}</div>}
        </section>
      )}
      {match.status !== 'setup' && (
        <section className="card">
          <div className="alert-info">
            Match has started — joining is closed. Watch live updates below.
          </div>
        </section>
      )}

      {manualError && <div className="alert-error" role="alert">{manualError}</div>}

      <div className="grid-2">
        {renderTeamCard('A')}
        {renderTeamCard('B')}
      </div>

      {match.toss?.decision && (
        <section className="card toss-summary-card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2 className="card-title">Toss Complete</h2>
              <p className="card-subtitle">
                {(match.toss.winnerTeam === 'A' ? match.settings.teamAName : match.settings.teamBName)} won the toss and elected to {match.toss.decision} first.
                {match.firstBattingTeam && (
                  <> ({match.firstBattingTeam === 'A' ? match.settings.teamAName : match.settings.teamBName} bats first)</>
                )}
              </p>
            </div>
            {isScorer && match.status === 'setup' && (
              <button type="button" className="btn btn-outline btn-sm" onClick={onOpenToss}>
                View / Redo Toss
              </button>
            )}
          </div>
        </section>
      )}

      {isScorer ? (
        <section className="card stack">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 className="card-title">{match.toss?.decision ? 'Ready to Start Match?' : 'Ready for Toss?'}</h2>
              <p className="card-subtitle">
                Each team needs at least 2 players before starting. Current:{' '}
                <strong>{match.settings.teamAName} {match.teams.A.length}/2</strong> •{' '}
                <strong>{match.settings.teamBName} {match.teams.B.length}/2</strong>
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={match.toss?.decision ? 'btn btn-outline' : 'btn btn-danger'}
                disabled={!readyForToss}
                onClick={onOpenToss}
              >
                {match.toss?.decision ? 'Toss Summary / Redo' : 'Go to Coin Toss →'}
              </button>
              {match.toss?.decision && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!readyForToss}
                  onClick={onGoToScoring}
                >
                  {match.status === 'setup' ? 'Start Match & Score →' : 'Go to Live Scoring →'}
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="card">
          <p className="card-subtitle" style={{ margin: 0, textAlign: 'center' }}>
            Read-only spectator view: players and match updates appear here automatically in real time.
          </p>
        </section>
      )}
    </div>
  );
}
