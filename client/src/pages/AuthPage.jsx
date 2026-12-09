import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { EyeIcon, LockIcon, MailIcon, ProfileIcon } from '../components/SvgIcons.jsx';

export default function AuthPage({ onSuccess }) {
  const { login, register, continueAsGuest } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errs = {};
    if (mode === 'register') {
      const cleanName = name.trim();
      if (cleanName.length < 2 || cleanName.length > 40) {
        errs.name = 'Name must be 2 to 40 characters.';
      }
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({ name: name.trim(), email: email.trim(), password });
      }
      if (onSuccess) onSuccess();
    } catch (err) {
      setServerError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setFieldErrors({});
    setServerError('');
  }

  return (
    <div className="auth-shell">
      <div className="auth-layout">
        <section className="auth-showcase" aria-label="About CricScore">
          <div className="showcase-top-row">
            <span className="showcase-badge">LIVE STADIUM SCORECARD</span>
            <span className="showcase-ticker">REAL-TIME SYNC</span>
          </div>

          <div className="showcase-brand">
            <span className="brand-mark brand-mark-lg" aria-hidden="true">CS</span>
            <div>
              <h1 className="showcase-title">
                Cric<span style={{ color: '#fde047' }}>Score</span>
              </h1>
              <p className="showcase-sub">Score every ball. Share every moment.</p>
            </div>
          </div>

          <ul className="showcase-points">
            <li>
              <span className="point-dot point-green" aria-hidden="true" />
              <div>
                <strong>Real-time ball-by-ball sync</strong>
                <span>Every phone watching your link updates instantly.</span>
              </div>
            </li>
            <li>
              <span className="point-dot point-amber" aria-hidden="true" />
              <div>
                <strong>Server-verified scoring & fair coin toss</strong>
                <span>True 50/50 toss, instant undo, and scorer protection.</span>
              </div>
            </li>
            <li>
              <span className="point-dot point-red" aria-hidden="true" />
              <div>
                <strong>Celebrations, charts & career stats</strong>
                <span>FOUR/SIX/OUT banners, Manhattan & Worm charts, leaderboards.</span>
              </div>
            </li>
          </ul>
        </section>

        <section className="card auth-card stack">
          <div className="auth-mobile-head">
            <span className="brand-mark" aria-hidden="true">CS</span>
            <div style={{ flex: 1 }}>
              <h2 className="card-title" style={{ color: '#ffffff' }}>
                Cric<span style={{ color: '#fde047' }}>Score</span>
              </h2>
              <p className="card-subtitle" style={{ color: '#dcfce7' }}>
                Score every ball. Share every moment.
              </p>
            </div>
            <span className="preview-live" aria-hidden="true">LIVE</span>
          </div>

          <div className="tabs-row" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Register
            </button>
          </div>

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Full Name</label>
                <div className="input-with-icon">
                  <span className="input-icon"><ProfileIcon size={18} /></span>
                  <input
                    id="auth-name"
                    type="text"
                    className="input"
                    value={name}
                    maxLength={40}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    autoComplete="name"
                  />
                </div>
                {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <div className="input-with-icon">
                <span className="input-icon"><MailIcon size={18} /></span>
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div className="input-with-icon">
                <span className="input-icon"><LockIcon size={18} /></span>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: '52px' }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  className="input-suffix-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            {serverError && (
              <div className="alert-error" role="alert">
                {serverError}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Login to CricScore'
                  : 'Create Account'}
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
            <button
              type="button"
              className="btn btn-outline btn-block"
              onClick={() => {
                continueAsGuest();
                if (onSuccess) onSuccess();
              }}
            >
              <EyeIcon />
              <span>Watch without login</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
