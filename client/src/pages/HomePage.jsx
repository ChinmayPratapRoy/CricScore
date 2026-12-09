import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { CricketIcon, EyeIcon } from '../components/SvgIcons.jsx';

export default function HomePage({ onOpenMatchCode, onStartCreateMatch, onOpenAuth }) {
  const { user, isAuthenticated } = useAuth();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');

  function handleJoinCode(e) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(cleaned)) {
      setCodeError('Enter a valid 6-character code (0, O, 1, I are not used).');
      return;
    }
    setCodeError('');
    onOpenMatchCode(cleaned);
  }

  return (
    <div className="stack home-stack">
      <section className="card card-stadium home-hero">
        <div className="home-hero-content">
          <span className="badge badge-amber" style={{ alignSelf: 'flex-start' }}>
            {isAuthenticated ? 'Scorer Ready' : 'Guest Mode'}
          </span>
          <h1 className="home-hero-title">
            {isAuthenticated ? `Welcome back, ${user.name}` : 'Welcome to CricScore'}
          </h1>
          <p className="card-subtitle home-hero-sub">
            {isAuthenticated
              ? 'Launch a new match with custom overs & toss, or enter a 6-character code to join live.'
              : 'Watch live ball-by-ball updates or join a match with a code. Log in anytime to create & score matches.'}
          </p>
        </div>

        <div className="home-hero-emblem" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="112" height="112" fill="none">
            <circle cx="60" cy="60" r="54" stroke="rgba(255,255,255,0.22)" strokeWidth="2" strokeDasharray="6 6" />
            <circle cx="60" cy="60" r="42" fill="rgba(0,0,0,0.22)" stroke="rgba(250,204,21,0.45)" strokeWidth="2" />
            <rect x="44" y="34" width="5" height="48" rx="2.5" fill="#fde68a" />
            <rect x="57.5" y="34" width="5" height="48" rx="2.5" fill="#fde68a" />
            <rect x="71" y="34" width="5" height="48" rx="2.5" fill="#fde68a" />
            <rect x="44" y="31" width="15" height="3.5" rx="1.5" fill="#fef3c7" />
            <rect x="61" y="31" width="15" height="3.5" rx="1.5" fill="#fef3c7" />
            <circle cx="80" cy="74" r="14" fill="#dc2626" stroke="#fca5a5" strokeWidth="2" />
            <path d="M74 63c3 6 3 16 0 22M86 63c-3 6-3 16 0 22" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="3 2" />
          </svg>
        </div>
      </section>

      <div className="grid-auto home-actions-grid">
        <section className="card action-card action-card-red stack">
          <div className="action-card-head">
            <span className="action-icon action-icon-red" aria-hidden="true">
              <EyeIcon size={22} />
            </span>
            <div>
              <h2 className="card-title">Join or Watch a Match</h2>
              <p className="card-subtitle">Enter the 6-character code shared by your scorer.</p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleJoinCode} noValidate style={{ marginTop: 'auto' }}>
            <div className="field">
              <label htmlFor="home-match-code">Match Code</label>
              <input
                id="home-match-code"
                type="text"
                className="input score-num match-code-input"
                maxLength={6}
                placeholder="AB23CD"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              {codeError && <span className="field-error">{codeError}</span>}
            </div>
            <button type="submit" className="btn btn-danger btn-block">
              Open Match
            </button>
          </form>
        </section>

        <section className="card action-card action-card-green stack">
          <div className="action-card-head">
            <span className="action-icon action-icon-green" aria-hidden="true">
              <CricketIcon size={22} />
            </span>
            <div>
              <h2 className="card-title">Create a New Match</h2>
              <p className="card-subtitle">
                Configure overs, venue, squad size, bowler limits, and share your invite link.
              </p>
            </div>
          </div>

          <div className="stack" style={{ marginTop: 'auto' }}>
            {isAuthenticated ? (
              <button type="button" className="btn btn-primary btn-block" onClick={onStartCreateMatch}>
                + Create Match
              </button>
            ) : (
              <>
                <div className="alert-info">
                  Guests cannot create matches. Log in or register to become a scorer.
                </div>
                <button type="button" className="btn btn-primary btn-block" onClick={onOpenAuth}>
                  Login / Register to Create Match
                </button>
              </>
            )}
          </div>
        </section>
      </div>

      <section className="home-steps-grid" aria-label="How CricScore works">
        <div className="card step-tile">
          <span className="step-num score-num">01</span>
          <h3 className="step-title">Setup & Share Link</h3>
          <p className="card-subtitle">
            Customize overs (1–50), players per team, and share your 6-character match link.
          </p>
        </div>
        <div className="card step-tile">
          <span className="step-num score-num">02</span>
          <h3 className="step-title">Live Lobby & Toss</h3>
          <p className="card-subtitle">
            Players join teams in real time while a true 50/50 server coin toss decides bat or bowl.
          </p>
        </div>
        <div className="card step-tile">
          <span className="step-num score-num">03</span>
          <h3 className="step-title">Score, Celebrate & Stats</h3>
          <p className="card-subtitle">
            Sync every delivery with FOUR/SIX/OUT banners, Manhattan & Worm charts, and career stats.
          </p>
        </div>
      </section>
    </div>
  );
}
