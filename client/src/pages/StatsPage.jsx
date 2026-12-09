import { useCallback, useEffect, useState } from 'react';
import { claimPlayerProfile, fetchCareerStats } from '../api/stats.js';
import { useAuth } from '../hooks/useAuth.jsx';

export default function StatsPage() {
  const { user, isAuthenticated } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [claimName, setClaimName] = useState(user?.name || '');
  const [claimMsg, setClaimMsg] = useState('');
  const [claimError, setClaimError] = useState('');
  const [claiming, setClaiming] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchCareerStats();
      setStats(res);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load career stats.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  async function handleClaim(e) {
    e.preventDefault();
    setClaimMsg('');
    setClaimError('');
    const clean = claimName.replace(/\s+/g, ' ').trim();
    if (clean.length < 2 || clean.length > 25) {
      setClaimError('Enter a player name (2 to 25 characters).');
      return;
    }
    setClaiming(true);
    try {
      const res = await claimPlayerProfile(clean);
      setClaimMsg(res.message);
      await loadStats();
    } catch (err) {
      setClaimError(err.message || 'Could not claim player profile.');
    } finally {
      setClaiming(false);
    }
  }

  if (loading) {
    return (
      <section className="card">
        <h1 className="card-title">Career Stats & Leaderboards</h1>
        <p className="card-subtitle">Aggregating ball logs…</p>
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h1 className="card-title">Career Stats & Leaderboards</h1>
            <p className="card-subtitle">
              Computed from MongoDB ball logs across {stats?.matchesCount || 0} completed match
              {stats?.matchesCount === 1 ? '' : 'es'}.
            </p>
          </div>
          <span className="badge badge-green">Ball-Log Aggregation</span>
        </div>

        {error && <div className="alert-error">{error}</div>}
      </section>

      {isAuthenticated && (
        <section className="card stack">
          <div>
            <h2 className="card-title">Claim a Player Profile</h2>
            <p className="card-subtitle">
              Joined a match earlier via link before creating an account? Link those match stats to your account.
            </p>
          </div>

          <form className="join-link-form" onSubmit={handleClaim} noValidate>
            <div className="field">
              <label htmlFor="claim-player-name">Player Name Used in Match</label>
              <input
                id="claim-player-name"
                type="text"
                className="input"
                maxLength={25}
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                placeholder="e.g. Rohit"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={claiming}>
              {claiming ? 'Linking…' : 'Claim Stats'}
            </button>
          </form>

          {stats?.claimableNames?.length > 0 && (
            <div className="chip-row">
              {stats.claimableNames.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className="chip-btn chip-btn-sm"
                  onClick={() => setClaimName(item.name)}
                >
                  {item.name} ({item.count})
                </button>
              ))}
            </div>
          )}

          {claimError && <div className="alert-error" role="alert">{claimError}</div>}
          {claimMsg && <div className="badge badge-green" role="status">{claimMsg}</div>}
        </section>
      )}

      {!stats || stats.matchesCount === 0 ? (
        <section className="card">
          <p className="card-subtitle" style={{ margin: 0 }}>
            No completed matches yet. Finish a match to populate career batting, bowling, and leaderboards.
          </p>
        </section>
      ) : (
        <>
          <div className="grid-2">
            <section className="card stack">
              <h2 className="card-title">Top Run Scorers</h2>
              {stats.topRunScorers.length === 0 ? (
                <div className="empty-box">No batting stats yet.</div>
              ) : (
                <ul className="roster-list">
                  {stats.topRunScorers.map((p, idx) => (
                    <li key={p.id} className="player-row">
                      <span className="player-row-name">{idx + 1}. {p.name}</span>
                      <span className="badge badge-green score-num">{p.runs} runs (HS {p.highestLabel})</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card stack">
              <h2 className="card-title">Top Wicket Takers</h2>
              {stats.topWicketTakers.length === 0 ? (
                <div className="empty-box">No bowling stats yet.</div>
              ) : (
                <ul className="roster-list">
                  {stats.topWicketTakers.map((p, idx) => (
                    <li key={p.id} className="player-row">
                      <span className="player-row-name">{idx + 1}. {p.name}</span>
                      <span className="badge badge-red score-num">{p.wickets} wkts (Best {p.bestFigures})</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card stack">
            <h2 className="card-title">Career Batting</h2>
            <div className="table-wrap">
              <table className="score-table">
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>M</th>
                    <th>Inn</th>
                    <th>NO</th>
                    <th>Runs</th>
                    <th>BF</th>
                    <th>HS</th>
                    <th>Avg</th>
                    <th>SR</th>
                    <th>4s</th>
                    <th>6s</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.batting.map((b) => (
                    <tr key={b.id}>
                      <td><strong>{b.name}</strong></td>
                      <td className="score-num">{b.matches}</td>
                      <td className="score-num">{b.innings}</td>
                      <td className="score-num">{b.notOuts}</td>
                      <td className="score-num"><strong>{b.runs}</strong></td>
                      <td className="score-num">{b.ballsFaced}</td>
                      <td className="score-num">{b.highestLabel}</td>
                      <td className="score-num">{b.average}</td>
                      <td className="score-num">{b.strikeRate}</td>
                      <td className="score-num">{b.fours}</td>
                      <td className="score-num">{b.sixes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card stack">
            <h2 className="card-title">Career Bowling</h2>
            <div className="table-wrap">
              <table className="score-table">
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Ov</th>
                    <th>M</th>
                    <th>Runs</th>
                    <th>Wkts</th>
                    <th>Avg</th>
                    <th>Econ</th>
                    <th>Best</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.bowling.map((bw) => (
                    <tr key={bw.id}>
                      <td><strong>{bw.name}</strong></td>
                      <td className="score-num">{bw.oversText}</td>
                      <td className="score-num">{bw.maidens}</td>
                      <td className="score-num">{bw.runsConceded}</td>
                      <td className="score-num"><strong>{bw.wickets}</strong></td>
                      <td className="score-num">{bw.average}</td>
                      <td className="score-num">{bw.economy}</td>
                      <td className="score-num">{bw.bestFigures}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
