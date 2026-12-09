import { useEffect, useState } from 'react';
import { fetchMatchByCode, fetchMatches } from '../api/matches.js';
import { useAuth } from '../hooks/useAuth.jsx';
import ScorecardView from '../components/ScorecardView.jsx';
import MatchCharts from '../components/MatchCharts.jsx';
import BallCommentary from '../components/BallCommentary.jsx';
import MotmCard from '../components/MotmCard.jsx';

export default function HistoryPage({ onOpenMatch }) {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailBundle, setDetailBundle] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMatches()
      .then((res) => {
        if (active) setMatches(res.matches || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load matches.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function openCompletedDetail(code) {
    setLoadingDetail(true);
    setError('');
    try {
      const res = await fetchMatchByCode(code);
      setDetailBundle(res);
    } catch (err) {
      setError(err.message || 'Could not load match scorecard.');
    } finally {
      setLoadingDetail(false);
    }
  }

  if (loading || loadingDetail) {
    return (
      <section className="card">
        <h1 className="card-title">Match History</h1>
        <p className="card-subtitle">Loading…</p>
      </section>
    );
  }

  if (detailBundle) {
    const m = detailBundle.match;
    const st = detailBundle.state;
    return (
      <div className="stack">
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <span className="badge badge-green">{m.status}</span>
              <h1 className="card-title" style={{ marginTop: '6px' }}>
                {m.settings.teamAName} vs {m.settings.teamBName}
              </h1>
              <p className="card-subtitle">
                {m.venue} • {m.settings.oversPerInnings} overs • {st.result?.summaryText || 'Match Scorecard'}
              </p>
            </div>
            <button type="button" className="btn btn-outline" onClick={() => setDetailBundle(null)}>
              ← Back to History
            </button>
          </div>
        </section>

        {detailBundle.motm && <MotmCard motm={detailBundle.motm} />}
        <ScorecardView match={m} state={st} />
        <MatchCharts state={st} />
        <BallCommentary commentary={detailBundle.commentary || []} />
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div>
          <h1 className="card-title">Match History</h1>
          <p className="card-subtitle">
            {matches.length === 0
              ? 'No matches created yet.'
              : `${matches.length} match${matches.length === 1 ? '' : 'es'} recorded`}
          </p>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {matches.length > 0 && (
          <div className="history-grid">
            {matches.map((m) => {
              const isScorer = Boolean(user && user.id === m.scorerId);
              const canManage = isScorer && m.status === 'setup' && !m.settingsLocked;
              const dateText = new Date(m.createdAt).toLocaleDateString();

              return (
                <article key={m.id} className="card match-item-card stack">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <h2 className="card-title" style={{ fontSize: '1.04rem' }}>
                        {m.settings.teamAName} vs {m.settings.teamBName}
                      </h2>
                      <p className="card-subtitle">
                        {m.venue} • {m.settings.oversPerInnings} ov • {dateText}
                      </p>
                    </div>
                    <span className={`badge ${m.status === 'live' ? 'badge-red' : m.status === 'completed' ? 'badge-green' : 'badge-amber'}`}>
                      {m.status}
                    </span>
                  </div>

                  {m.scoreSummary && (
                    <div className="score-num" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                      {m.scoreSummary}
                    </div>
                  )}

                  {m.resultSummary && (
                    <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--green)' }}>
                      {m.resultSummary}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: 'auto' }}>
                    <span className="score-num" style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Code: {m.matchCode}
                    </span>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => onOpenMatch(m.matchCode, true)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenMatch(m.matchCode, false)}
                          >
                            Players
                          </button>
                        </>
                      ) : m.status === 'completed' ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => openCompletedDetail(m.matchCode)}
                        >
                          Full Scorecard
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onOpenMatch(m.matchCode, false)}
                        >
                          Open
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
