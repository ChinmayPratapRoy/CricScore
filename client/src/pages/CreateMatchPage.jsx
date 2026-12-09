import { useState } from 'react';
import { createMatch } from '../api/matches.js';
import MatchSettingsForm from '../components/MatchSettingsForm.jsx';
import MatchShareBox from '../components/MatchShareBox.jsx';

export default function CreateMatchPage({ onBack, onOpenLobby }) {
  const [createdMatch, setCreatedMatch] = useState(null);

  async function handleCreate(payload) {
    const res = await createMatch(payload);
    setCreatedMatch(res.match);
  }

  if (createdMatch) {
    return (
      <div className="stack">
        <section className="card stack">
          <div>
            <span className="badge badge-green">Match Created</span>
            <h1 className="card-title" style={{ marginTop: '8px' }}>
              {createdMatch.settings.teamAName} vs {createdMatch.settings.teamBName}
            </h1>
            <p className="card-subtitle">
              Share this code or link so players can join and spectators can watch live.
            </p>
          </div>

          <MatchShareBox
            match={createdMatch}
            onNextPlayers={() => onOpenLobby(createdMatch.matchCode)}
          />
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h1 className="card-title">Create New Match</h1>
            <p className="card-subtitle">
              Configure teams, venue, overs, and bowler limits. Settings lock once the first ball is bowled.
            </p>
          </div>
          <button type="button" className="btn btn-outline" onClick={onBack}>
            ← Back
          </button>
        </div>

        <MatchSettingsForm submitLabel="Create Match & Generate Code" onSubmit={handleCreate} />
      </section>
    </div>
  );
}
