import { useCallback, useEffect, useState } from 'react';
import { fetchMatchByCode, flipMatchToss, submitTossDecision } from '../api/matches.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { useReducedMotion } from '../hooks/useReducedMotion.js';
import { useMatchSocket } from '../hooks/useSocket.js';
import CoinToss3D from '../components/CoinToss3D.jsx';

export default function TossPage({ matchCode, onBackToLobby, onGoToScoring }) {
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [calledByTeam, setCalledByTeam] = useState('A');
  const [call, setCall] = useState('heads');
  const [flipping, setFlipping] = useState(false);
  const [flipKey, setFlipKey] = useState(0);
  const [redoMode, setRedoMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadMatch = useCallback(async () => {
    try {
      const res = await fetchMatchByCode(matchCode);
      setMatch(res.match);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load match.');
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
    onToss: (payload) => {
      if (payload?.match) setMatch(payload.match);
      if (payload?.toss?.result && !payload?.toss?.decision) {
        setFlipKey((k) => k + 1);
        if (!reducedMotion) {
          setFlipping(true);
          setTimeout(() => setFlipping(false), 1550);
        }
      }
    },
    onReconnectFetch: loadMatch,
  });

  if (loading) {
    return (
      <section className="card">
        <p className="card-subtitle">Loading coin toss…</p>
      </section>
    );
  }

  if (!match) {
    return (
      <section className="card stack">
        <div className="alert-error">{error || 'Match not found.'}</div>
        <button type="button" className="btn btn-primary" onClick={onBackToLobby}>
          Back to Players
        </button>
      </section>
    );
  }

  const isScorer = Boolean(user && user.id === match.scorerId);
  const toss = match.toss;
  const hasTossResult = Boolean(toss?.result && toss?.winnerTeam);
  const hasDecision = Boolean(hasTossResult && toss?.decision);
  const showFlipForm = isScorer && match.status === 'setup' && (!hasTossResult || redoMode);

  const teamName = (key) => (key === 'A' ? match.settings.teamAName : match.settings.teamBName);
  const winnerName = toss?.winnerTeam ? teamName(toss.winnerTeam) : '';
  const callerName = toss?.calledByTeam ? teamName(toss.calledByTeam) : '';
  const firstBattingName = match.firstBattingTeam ? teamName(match.firstBattingTeam) : '';

  async function handleFlipCoin(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setRedoMode(false);
    setFlipKey((k) => k + 1);
    if (!reducedMotion) {
      setFlipping(true);
    }
    try {
      const res = await flipMatchToss(match.matchCode, { calledByTeam, call });
      if (!reducedMotion) {
        setTimeout(() => {
          setMatch(res.match);
          setFlipping(false);
        }, 1500);
      } else {
        setMatch(res.match);
      }
    } catch (err) {
      setFlipping(false);
      setError(err.message || 'Coin toss failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(decision) {
    setError('');
    setSubmitting(true);
    try {
      const res = await submitTossDecision(match.matchCode, { decision });
      setMatch(res.match);
    } catch (err) {
      setError(err.message || 'Could not save toss decision.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span className="badge badge-amber">Server-Verified 50/50 Toss</span>
            <h1 className="card-title" style={{ marginTop: '6px' }}>
              {match.settings.teamAName} vs {match.settings.teamBName}
            </h1>
            <p className="card-subtitle">Ground: {match.venue} • Code {match.matchCode}</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={onBackToLobby}>
            ← Back to Players
          </button>
        </div>

        <CoinToss3D result={toss?.result || 'heads'} flipping={flipping} flipKey={flipKey} />

        {error && <div className="alert-error" role="alert">{error}</div>}

        {showFlipForm && (
          <form className="form-stack" onSubmit={handleFlipCoin}>
            <div className="grid-2">
              <div className="field">
                <label>Calling Team</label>
                <div className="chip-row">
                  <button
                    type="button"
                    className={`chip-btn ${calledByTeam === 'A' ? 'active' : ''}`}
                    onClick={() => setCalledByTeam('A')}
                  >
                    {match.settings.teamAName}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${calledByTeam === 'B' ? 'active' : ''}`}
                    onClick={() => setCalledByTeam('B')}
                  >
                    {match.settings.teamBName}
                  </button>
                </div>
              </div>

              <div className="field">
                <label>Team Call</label>
                <div className="chip-row">
                  <button
                    type="button"
                    className={`chip-btn ${call === 'heads' ? 'active' : ''}`}
                    onClick={() => setCall('heads')}
                  >
                    Heads
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${call === 'tails' ? 'active' : ''}`}
                    onClick={() => setCall('tails')}
                  >
                    Tails
                  </button>
                </div>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting || flipping}>
              {flipping ? 'Flipping Coin…' : 'Flip Coin'}
            </button>
          </form>
        )}

        {!flipping && hasTossResult && !hasDecision && !redoMode && (
          <div className="stack" style={{ textAlign: 'center' }}>
            <div className="toss-result-banner">
              <strong>{winnerName} won the toss!</strong>
              <span>
                {callerName} called {toss.call.toUpperCase()} — coin landed on {toss.result.toUpperCase()}.
              </span>
            </div>

            {isScorer ? (
              <div className="stack">
                <p className="card-subtitle" style={{ margin: 0 }}>
                  Choose what <strong>{winnerName}</strong> elected to do:
                </p>
                <div className="grid-2">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={submitting}
                    onClick={() => handleDecision('bat')}
                  >
                    Bat First
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={submitting}
                    onClick={() => handleDecision('bowl')}
                  >
                    Bowl First
                  </button>
                </div>
                {match.status === 'setup' && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setRedoMode(true)}
                  >
                    Redo Toss
                  </button>
                )}
              </div>
            ) : (
              <p className="card-subtitle">Waiting for {winnerName} to choose Bat or Bowl…</p>
            )}
          </div>
        )}

        {!flipping && hasDecision && !redoMode && (
          <div className="stack">
            <div className="toss-summary-card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <h2 className="card-title">Toss Summary</h2>
                <span className="badge badge-green">{firstBattingName} bats first</span>
              </div>

              <div className="settings-summary-grid">
                <div className="summary-tile">
                  <span className="summary-label">Called By</span>
                  <strong className="summary-val">{callerName} ({toss.call})</strong>
                </div>
                <div className="summary-tile">
                  <span className="summary-label">Coin Result</span>
                  <strong className="summary-val" style={{ textTransform: 'capitalize' }}>{toss.result}</strong>
                </div>
                <div className="summary-tile">
                  <span className="summary-label">Toss Winner</span>
                  <strong className="summary-val">{winnerName}</strong>
                </div>
                <div className="summary-tile">
                  <span className="summary-label">Decision</span>
                  <strong className="summary-val" style={{ textTransform: 'capitalize' }}>{toss.decision} first</strong>
                </div>
              </div>
            </div>

            {isScorer && (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {match.status === 'setup' && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setRedoMode(true)}
                  >
                    Redo Toss
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={onBackToLobby}
                >
                  ← Back to Players
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: '1 1 220px' }}
                  onClick={onGoToScoring}
                >
                  Start Match & Score →
                </button>
              </div>
            )}
          </div>
        )}

        {!isScorer && !hasTossResult && !flipping && (
          <p className="card-subtitle" style={{ textAlign: 'center' }}>
            Waiting for the scorer to flip the coin… Updates will appear live.
          </p>
        )}
      </section>
    </div>
  );
}
