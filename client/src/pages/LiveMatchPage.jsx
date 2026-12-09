import { useCallback, useEffect, useRef, useState } from 'react';
import {
  assignNextBatter,
  assignNextBowler,
  fetchMatchByCode,
  recordBall,
  startMatchInnings,
  undoLastBall,
} from '../api/matches.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { useMatchSocket } from '../hooks/useSocket.js';
import BottomSheet from '../components/BottomSheet.jsx';
import ScoringKeypad from '../components/ScoringKeypad.jsx';
import MatchShareBox from '../components/MatchShareBox.jsx';
import CelebrationOverlay from '../components/CelebrationOverlay.jsx';
import ScorecardView from '../components/ScorecardView.jsx';
import MatchCharts from '../components/MatchCharts.jsx';
import BallCommentary from '../components/BallCommentary.jsx';
import MotmCard from '../components/MotmCard.jsx';

const WICKET_TYPES = [
  { id: 'bowled', label: 'Bowled' },
  { id: 'caught', label: 'Caught' },
  { id: 'lbw', label: 'LBW' },
  { id: 'runout', label: 'Run out' },
  { id: 'stumped', label: 'Stumped' },
  { id: 'hitwicket', label: 'Hit wicket' },
];

export default function LiveMatchPage({ matchCode, muted = false, onBackHome, onBackToLobby }) {
  const { user } = useAuth();
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeSheet, setActiveSheet] = useState(null); // null | 'openers' | 'nextBatter' | 'nextBowler' | 'wide' | 'bye' | 'legbye' | 'wicket'
  const [wicketOnNoBall, setWicketOnNoBall] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState('scorecard'); // 'scorecard' | 'charts' | 'commentary'

  // Sheet form states
  const [openStriker, setOpenStriker] = useState('');
  const [openNonStriker, setOpenNonStriker] = useState('');
  const [openBowler, setOpenBowler] = useState('');

  const [wicketType, setWicketType] = useState('bowled');
  const [wicketFielder, setWicketFielder] = useState('');
  const [wicketDismissed, setWicketDismissed] = useState('');
  const [wicketRunoutRuns, setWicketRunoutRuns] = useState(0);

  const prevRunsRef = useRef(0);
  const [scorePop, setScorePop] = useState(false);
  const [celebrationEvent, setCelebrationEvent] = useState(null);
  const seenCelebrationIdsRef = useRef(new Set());

  const triggerCelebration = useCallback((celeb) => {
    if (!celeb || !celeb.id) return;
    if (seenCelebrationIdsRef.current.has(celeb.id)) return;
    seenCelebrationIdsRef.current.add(celeb.id);
    setCelebrationEvent(celeb);
  }, []);

  const applyBundle = useCallback((nextBundle) => {
    if (!nextBundle?.match) return;
    setBundle(nextBundle);
    setError('');
  }, []);

  const loadMatch = useCallback(async () => {
    try {
      const res = await fetchMatchByCode(matchCode);
      applyBundle(res);
    } catch (err) {
      setError(err.message || 'Could not load match.');
    } finally {
      setLoading(false);
    }
  }, [matchCode, applyBundle]);

  useEffect(() => {
    setLoading(true);
    loadMatch();
  }, [loadMatch]);

  useMatchSocket(matchCode, {
    onMatchUpdated: (payload) => {
      if (payload?.state) applyBundle(payload);
      else loadMatch();
    },
    onCelebration: triggerCelebration,
    onReconnectFetch: loadMatch,
  });

  const match = bundle?.match;
  const state = bundle?.state;
  const inn = state?.currentInnings;
  const isScorer = Boolean(user && match && user.id === match.scorerId);

  // Score micro-animation when runs change
  useEffect(() => {
    if (!inn) return;
    if (inn.totalRuns !== prevRunsRef.current) {
      prevRunsRef.current = inn.totalRuns;
      setScorePop(true);
      const t = setTimeout(() => setScorePop(false), 320);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [inn?.totalRuns]);

  // Auto-open prompt sheets for scorer when required
  useEffect(() => {
    if (!isScorer || !state || state.isMatchCompleted || !inn) return;
    if (inn.needsOpeners) {
      const batList = match.teams[inn.battingTeamKey] || [];
      const bowlList = match.teams[inn.bowlingTeamKey] || [];
      setOpenStriker(batList[0]?.id || '');
      setOpenNonStriker(batList[1]?.id || '');
      setOpenBowler(bowlList[0]?.id || '');
      setActiveSheet('openers');
    } else if (inn.needsNextBatter) {
      setActiveSheet('nextBatter');
    } else if (inn.needsNextBowler) {
      setActiveSheet('nextBowler');
    }
  }, [
    isScorer,
    state?.isMatchCompleted,
    inn?.inningsNumber,
    inn?.needsOpeners,
    inn?.needsNextBatter,
    inn?.needsNextBowler,
  ]);

  if (loading) {
    return (
      <section className="card">
        <p className="card-subtitle">Loading live match {matchCode}…</p>
      </section>
    );
  }

  if (!bundle || !match || !state || !inn) {
    return (
      <section className="card stack">
        <div className="alert-error">{error || 'Match not found.'}</div>
        <button type="button" className="btn btn-primary" onClick={onBackHome}>
          Back to Home
        </button>
      </section>
    );
  }

  const canScore =
    isScorer &&
    !state.isMatchCompleted &&
    !inn.needsOpeners &&
    !inn.needsNextBatter &&
    !inn.needsNextBowler;

  const strikerObj = inn.battingCard.find((b) => b.playerId === inn.strikerId);
  const nonStrikerObj = inn.battingCard.find((b) => b.playerId === inn.nonStrikerId);
  const bowlerObj = inn.bowlingCard.find((bw) => bw.playerId === inn.bowlerId);

  const battingSquad = match.teams[inn.battingTeamKey] || [];
  const bowlingSquad = match.teams[inn.bowlingTeamKey] || [];
  const eligibleBowlerSet = new Set((bundle.eligibleBowlers || []).map((p) => p.id));
  const maxBowlerBalls = match.settings.maxOversPerBowler * 6;
  const bowlerBallsMap = new Map(inn.bowlingCard.map((bw) => [bw.playerId, bw.legalBalls]));

  const visibleInnNumber =
    scorecardInn && (scorecardInn === 1 || state.innings[0].isCompleted)
      ? scorecardInn
      : state.currentInningsNumber;
  const cardInn = state.innings[visibleInnNumber - 1];

  async function handleStartInnings(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const next = await startMatchInnings(match.matchCode, {
        strikerId: openStriker,
        nonStrikerId: openNonStriker,
        bowlerId: openBowler,
      });
      applyBundle(next);
      setActiveSheet(null);
    } catch (err) {
      setError(err.message || 'Could not start innings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordBall(payload) {
    setError('');
    setBusy(true);
    try {
      const next = await recordBall(match.matchCode, payload);
      applyBundle(next);
      if (next.celebration) {
        triggerCelebration(next.celebration);
      }
    } catch (err) {
      setError(err.message || 'Could not record delivery.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePickNextBatter(playerId) {
    setError('');
    setBusy(true);
    try {
      const next = await assignNextBatter(match.matchCode, playerId);
      applyBundle(next);
      setActiveSheet(null);
    } catch (err) {
      setError(err.message || 'Could not assign next batter.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePickNextBowler(playerId) {
    setError('');
    setBusy(true);
    try {
      const next = await assignNextBowler(match.matchCode, playerId);
      applyBundle(next);
      setActiveSheet(null);
    } catch (err) {
      setError(err.message || 'Could not assign next bowler.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    setError('');
    setBusy(true);
    try {
      const next = await undoLastBall(match.matchCode);
      applyBundle(next);
      setActiveSheet(null);
    } catch (err) {
      setError(err.message || 'Could not undo last ball.');
    } finally {
      setBusy(false);
    }
  }

  function openWicketDialog({ onNoBall }) {
    setWicketOnNoBall(onNoBall);
    setWicketType(onNoBall ? 'runout' : 'bowled');
    setWicketFielder('');
    setWicketDismissed(inn.strikerId || '');
    setWicketRunoutRuns(0);
    setActiveSheet('wicket');
  }

  function handleConfirmWicket(e) {
    e.preventDefault();
    const needsFielder = ['caught', 'stumped', 'runout'].includes(wicketType);
    const payload = {
      extraType: wicketOnNoBall ? 'noball' : 'none',
      extraRuns: wicketOnNoBall ? 1 : 0,
      runsOffBat: wicketType === 'runout' ? Number(wicketRunoutRuns) : 0,
      wicket: {
        type: wicketType,
        dismissedPlayerId: wicketType === 'runout' ? wicketDismissed : inn.strikerId,
        fielderId: needsFielder && wicketFielder ? wicketFielder : null,
      },
    };
    setActiveSheet(null);
    handleRecordBall(payload);
  }

  return (
    <div className="stack">
      <CelebrationOverlay
        event={celebrationEvent}
        muted={muted}
        onComplete={() => setCelebrationEvent(null)}
      />
      {/* Live Scoreboard Header */}
      <section className="card card-stadium live-hero" aria-live="polite">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#dcfce7' }}>
              {inn.battingTeamName} vs {inn.bowlingTeamName} • {match.venue}
            </div>
            <div className="live-score-row">
              <span className={`score-num live-score-big ${scorePop ? 'score-pop' : ''}`}>
                {inn.totalRuns}/{inn.wickets}
              </span>
              <span className="score-num live-overs">
                ({inn.oversText} / {match.settings.oversPerInnings} ov)
              </span>
            </div>
            {state.currentInningsNumber === 2 && (
              <div style={{ fontSize: '0.86rem', color: '#cbd5e1', marginTop: '2px' }}>
                1st Innings ({state.innings[0].battingTeamName}): {state.innings[0].totalRuns}/{state.innings[0].wickets} ({state.innings[0].oversText} ov)
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-amber">{isScorer ? 'Scorer' : 'Live Spectator'}</span>
            {match.settingsLocked && <span className="badge badge-green">Locked</span>}
          </div>
        </div>

        <div className="live-meta-strip">
          <span>CRR: <strong className="score-num">{inn.runRate}</strong></span>
          <span>Extras: <strong className="score-num">{inn.extras.total}</strong></span>
          <span>Code: <strong className="score-num">{match.matchCode}</strong></span>
        </div>

        {state.chase && !state.isMatchCompleted && (
          <div className="chase-strip">
            Target <strong className="score-num">{state.chase.target}</strong> • Need{' '}
            <strong className="score-num">{state.chase.runsNeeded}</strong> off{' '}
            <strong className="score-num">{state.chase.ballsLeft}</strong> ball{state.chase.ballsLeft === 1 ? '' : 's'} • RRR{' '}
            <strong className="score-num">{state.chase.requiredRunRate}</strong>
          </div>
        )}

        {state.isMatchCompleted && state.result && (
          <div className="result-strip" role="status">
            {state.result.summaryText}
          </div>
        )}
      </section>

      {error && <div className="alert-error" role="alert">{error}</div>}

      {/* Current Crease & Over Chips */}
      {!state.isMatchCompleted && (
        <section className="card stack">
          <div className="grid-2">
            <div className="crease-panel">
              <span className="summary-label">Batters</span>
              <div className="batter-line on-strike">
                <span>{strikerObj ? `${strikerObj.name} ★` : 'Select striker'}</span>
                <span className="score-num">
                  {strikerObj ? `${strikerObj.runs} (${strikerObj.balls})` : '—'}
                </span>
              </div>
              <div className="batter-line">
                <span>{nonStrikerObj ? nonStrikerObj.name : 'Select non-striker'}</span>
                <span className="score-num">
                  {nonStrikerObj ? `${nonStrikerObj.runs} (${nonStrikerObj.balls})` : '—'}
                </span>
              </div>
              {inn.activePartnership && (
                <div className="card-subtitle" style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                  Partnership: <strong className="score-num">{inn.activePartnership.runs}</strong> ({inn.activePartnership.balls} balls)
                </div>
              )}
            </div>

            <div className="crease-panel">
              <span className="summary-label">Current Bowler</span>
              <div className="batter-line on-strike">
                <span>{bowlerObj ? bowlerObj.name : 'Select bowler'}</span>
                <span className="score-num">
                  {bowlerObj ? `${bowlerObj.oversText}-${bowlerObj.maidens}-${bowlerObj.runs}-${bowlerObj.wickets}` : '—'}
                </span>
              </div>
              <div className="card-subtitle" style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                Max {match.settings.maxOversPerBowler} ov / bowler
              </div>
            </div>
          </div>

          <div>
            <span className="summary-label" style={{ display: 'block', marginBottom: '6px' }}>
              Current Over
            </span>
            <div className="over-chips-row">
              {inn.currentOverBalls.length === 0 ? (
                <span className="card-subtitle">No balls bowled in this over yet.</span>
              ) : (
                inn.currentOverBalls.map((chip) => (
                  <span
                    key={chip.id}
                    className={`over-chip ${
                      chip.isWicket
                        ? 'chip-wicket'
                        : chip.isSix
                          ? 'chip-six'
                          : chip.isFour
                            ? 'chip-four'
                            : chip.isExtra
                              ? 'chip-extra'
                              : ''
                    }`}
                  >
                    {chip.label}
                  </span>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* Scorer Keypad */}
      {isScorer && !state.isMatchCompleted && (
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h2 className="card-title">Live Scoring Keypad</h2>
            <span className="badge badge-green">{inn.battingTeamName} batting</span>
          </div>

          {inn.needsOpeners && (
            <div className="prompt-banner">
              <strong>
                {state.currentInningsNumber === 2 ? '2nd Innings ready!' : 'Select opening batters & bowler'}
              </strong>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveSheet('openers')}>
                Pick Openers
              </button>
            </div>
          )}

          {!inn.needsOpeners && inn.needsNextBatter && (
            <div className="prompt-banner">
              <strong>Wicket fell! Pick the next batter.</strong>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setActiveSheet('nextBatter')}>
                Pick Batter
              </button>
            </div>
          )}

          {!inn.needsOpeners && !inn.needsNextBatter && inn.needsNextBowler && (
            <div className="prompt-banner">
              <strong>Over complete! Pick the next bowler.</strong>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveSheet('nextBowler')}>
                Pick Bowler
              </button>
            </div>
          )}

          <ScoringKeypad
            disabled={!canScore}
            canUndo={bundle.balls.length > 0}
            busy={busy}
            onRecordRun={handleRecordBall}
            onOpenWide={() => setActiveSheet('wide')}
            onOpenBye={() => setActiveSheet('bye')}
            onOpenLegBye={() => setActiveSheet('legbye')}
            onOpenWicket={openWicketDialog}
            onUndo={handleUndo}
          />
        </section>
      )}

      {!isScorer && !state.isMatchCompleted && (
        <section className="card">
          <p className="card-subtitle" style={{ margin: 0, textAlign: 'center' }}>
            Read-only spectator mode — updates live via Socket.io as every ball is bowled.
          </p>
        </section>
      )}

      {state.isMatchCompleted && bundle.motm && <MotmCard motm={bundle.motm} />}

      <div className="sub-tabs" role="tablist" aria-label="Match analytics">
        {[
          { id: 'scorecard', label: 'Scorecard' },
          { id: 'charts', label: 'Charts' },
          { id: 'commentary', label: 'Commentary' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeSubTab === t.id}
            className={`sub-tab-btn ${activeSubTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveSubTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeSubTab === 'scorecard' && <ScorecardView match={match} state={state} />}
      {activeSubTab === 'charts' && <MatchCharts state={state} />}
      {activeSubTab === 'commentary' && <BallCommentary commentary={bundle.commentary || []} />}

      <section className="card stack">
        <MatchShareBox match={match} />
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" onClick={onBackToLobby}>
            Match Lobby & Squads
          </button>
          <button type="button" className="btn btn-outline" onClick={onBackHome}>
            ← All Matches
          </button>
        </div>
      </section>

      {/* Bottom Sheet: Opening Batters & Bowler */}
      <BottomSheet
        open={activeSheet === 'openers'}
        title={`Start Innings ${state.currentInningsNumber}`}
        onClose={() => setActiveSheet(null)}
      >
        <form className="form-stack" onSubmit={handleStartInnings}>
          <div className="field">
            <label htmlFor="open-striker">Opening Striker ({inn.battingTeamName})</label>
            <select
              id="open-striker"
              className="select"
              value={openStriker}
              onChange={(e) => setOpenStriker(e.target.value)}
            >
              {battingSquad.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="open-nonstriker">Opening Non-Striker</label>
            <select
              id="open-nonstriker"
              className="select"
              value={openNonStriker}
              onChange={(e) => setOpenNonStriker(e.target.value)}
            >
              {battingSquad.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="open-bowler">Opening Bowler ({inn.bowlingTeamName})</label>
            <select
              id="open-bowler"
              className="select"
              value={openBowler}
              onChange={(e) => setOpenBowler(e.target.value)}
            >
              {bowlingSquad.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Starting…' : 'Play Ball'}
          </button>
        </form>
      </BottomSheet>

      {/* Bottom Sheet: Next Batter */}
      <BottomSheet
        open={activeSheet === 'nextBatter'}
        title="Select Next Batter"
        onClose={() => setActiveSheet(null)}
      >
        <div className="sheet-options">
          {(bundle.availableBatters || []).map((p) => (
            <button
              key={p.id}
              type="button"
              className="sheet-option-btn"
              disabled={busy}
              onClick={() => handlePickNextBatter(p.id)}
            >
              <span>{p.name}</span>
              <span className="badge badge-green">Bat</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Next Bowler */}
      <BottomSheet
        open={activeSheet === 'nextBowler'}
        title="Select Next Bowler"
        onClose={() => setActiveSheet(null)}
      >
        <div className="sheet-options">
          {bowlingSquad.map((p) => {
            const eligible = eligibleBowlerSet.has(p.id);
            const bowled = bowlerBallsMap.get(p.id) || 0;
            let note = `${Math.floor(bowled / 6)}.${bowled % 6} / ${match.settings.maxOversPerBowler} ov`;
            if (bowled >= maxBowlerBalls) note = 'Max overs reached';
            else if (inn.lastCompletedOverBowlerId === p.id) note = 'Bowled last over';
            return (
              <button
                key={p.id}
                type="button"
                className="sheet-option-btn"
                disabled={!eligible || busy}
                onClick={() => handlePickNextBowler(p.id)}
              >
                <span>{p.name}</span>
                <span className="card-subtitle" style={{ fontSize: '0.8rem' }}>{note}</span>
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Wide */}
      <BottomSheet
        open={activeSheet === 'wide'}
        title="Wide Ball (+1 extra)"
        onClose={() => setActiveSheet(null)}
      >
        <div className="sheet-options">
          {[0, 1, 2, 3, 4].map((extra) => (
            <button
              key={extra}
              type="button"
              className="sheet-option-btn"
              onClick={() => {
                setActiveSheet(null);
                handleRecordBall({ extraType: 'wide', extraRuns: 1 + extra, runsOffBat: 0 });
              }}
            >
              <span>{extra === 0 ? 'Wide (1 run)' : `Wide + ${extra} run${extra > 1 ? 's' : ''}`}</span>
              <span className="badge badge-amber">{1 + extra} total</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Bye / Leg Bye */}
      <BottomSheet
        open={activeSheet === 'bye' || activeSheet === 'legbye'}
        title={activeSheet === 'bye' ? 'Byes (Team total only)' : 'Leg Byes (Team total only)'}
        onClose={() => setActiveSheet(null)}
      >
        <div className="sheet-options">
          {[1, 2, 3, 4].map((runs) => (
            <button
              key={runs}
              type="button"
              className="sheet-option-btn"
              onClick={() => {
                const type = activeSheet;
                setActiveSheet(null);
                handleRecordBall({ extraType: type, extraRuns: runs, runsOffBat: 0 });
              }}
            >
              <span>{runs} {activeSheet === 'bye' ? 'Bye' : 'Leg bye'}{runs > 1 ? 's' : ''}</span>
              <span className="badge badge-green">{runs}</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Wicket */}
      <BottomSheet
        open={activeSheet === 'wicket'}
        title={wicketOnNoBall ? 'Wicket on No Ball (Run Out only)' : 'Record Wicket'}
        onClose={() => setActiveSheet(null)}
      >
        <form className="form-stack" onSubmit={handleConfirmWicket}>
          <div className="field">
            <label>Dismissal Type</label>
            <div className="chip-row">
              {WICKET_TYPES.map((wt) => {
                const disabledType = wicketOnNoBall && wt.id !== 'runout';
                return (
                  <button
                    key={wt.id}
                    type="button"
                    disabled={disabledType}
                    className={`chip-btn ${wicketType === wt.id ? 'active' : ''}`}
                    onClick={() => setWicketType(wt.id)}
                  >
                    {wt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {['caught', 'stumped', 'runout'].includes(wicketType) && (
            <div className="field">
              <label htmlFor="wicket-fielder">Fielder</label>
              <select
                id="wicket-fielder"
                className="select"
                value={wicketFielder}
                onChange={(e) => setWicketFielder(e.target.value)}
              >
                <option value="">— Select fielder —</option>
                {bowlingSquad.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
          )}

          {wicketType === 'runout' && (
            <div className="grid-2">
              <div className="field">
                <label htmlFor="wicket-out-batter">Who is out?</label>
                <select
                  id="wicket-out-batter"
                  className="select"
                  value={wicketDismissed}
                  onChange={(e) => setWicketDismissed(e.target.value)}
                >
                  <option value={inn.strikerId || ''}>{strikerObj?.name || 'Striker'}</option>
                  <option value={inn.nonStrikerId || ''}>{nonStrikerObj?.name || 'Non-Striker'}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="wicket-runout-runs">Runs completed</label>
                <select
                  id="wicket-runout-runs"
                  className="select"
                  value={wicketRunoutRuns}
                  onChange={(e) => setWicketRunoutRuns(Number(e.target.value))}
                >
                  <option value={0}>0</option>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                </select>
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-danger btn-block" disabled={busy}>
            Confirm Wicket
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
