import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';

export default function ProfilePage({ onOpenAuth }) {
  const { user, isAuthenticated, saveProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [role, setRole] = useState(user?.role || 'all-rounder');
  const [battingStyle, setBattingStyle] = useState(user?.battingStyle || 'right-hand');
  const [bowlingArm, setBowlingArm] = useState(user?.bowlingArm || 'right-arm');
  const [bowlingStyle, setBowlingStyle] = useState(
    user?.bowlingStyle && user.bowlingStyle !== 'none' ? user.bowlingStyle : 'medium'
  );
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isAuthenticated) {
    return (
      <section className="card stack">
        <h1 className="card-title">Player Profile</h1>
        <div className="alert-info">
          You are watching as a guest. Create an account to save your profile and track career batting and bowling stats.
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
          Create Account or Login
        </button>
      </section>
    );
  }

  const showBatting = role === 'batter' || role === 'wicketkeeper' || role === 'all-rounder';
  const showBowling = role === 'bowler' || role === 'all-rounder';

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 40) {
      setError('Name must be 2 to 40 characters.');
      return;
    }

    setSaving(true);
    try {
      await saveProfile({
        name: cleanName,
        role,
        battingStyle: showBatting ? battingStyle : user?.battingStyle || 'right-hand',
        bowlingArm: showBowling ? bowlingArm : 'right-arm',
        bowlingStyle: showBowling ? (bowlingStyle === 'none' ? 'medium' : bowlingStyle) : 'none',
      });
      setSavedMsg('Profile saved.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h1 className="card-title">Player Profile</h1>
            <p className="card-subtitle">Choose your role and batting/bowling style.</p>
          </div>
          <span className="badge badge-green">Registered Account</span>
        </div>

        <form className="form-stack" onSubmit={handleSave} noValidate>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="profile-name">Display Name</label>
              <input
                id="profile-name"
                type="text"
                className="input"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                className="input"
                value={user.email}
                disabled
              />
            </div>
          </div>

          <div className="field">
            <label>Playing Role</label>
            <div className="chip-row" role="group" aria-label="Playing role">
              {[
                { id: 'batter', label: 'Batsman' },
                { id: 'bowler', label: 'Bowler' },
                { id: 'all-rounder', label: 'All-rounder' },
                { id: 'wicketkeeper', label: 'Wicketkeeper' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-btn ${role === opt.id ? 'active' : ''}`}
                  onClick={() => setRole(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {showBatting && (
            <div className="field">
              <label htmlFor="profile-style">Batting Style</label>
              <select
                id="profile-style"
                className="select"
                value={battingStyle}
                onChange={(e) => setBattingStyle(e.target.value)}
              >
                <option value="right-hand">Right-handed</option>
                <option value="left-hand">Left-handed</option>
              </select>
            </div>
          )}

          {showBowling && (
            <div className="grid-2">
              <div className="field">
                <label htmlFor="profile-bowling-arm">Bowling Arm</label>
                <select
                  id="profile-bowling-arm"
                  className="select"
                  value={bowlingArm}
                  onChange={(e) => setBowlingArm(e.target.value)}
                >
                  <option value="right-arm">Right-arm</option>
                  <option value="left-arm">Left-arm</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="profile-bowling-style">Bowling Style</label>
                <select
                  id="profile-bowling-style"
                  className="select"
                  value={bowlingStyle}
                  onChange={(e) => setBowlingStyle(e.target.value)}
                >
                  <option value="fast">Fast</option>
                  <option value="medium">Medium</option>
                  <option value="off-spin">Off-spin</option>
                  <option value="leg-spin">Leg-spin</option>
                  <option value="orthodox">Left-arm orthodox</option>
                  <option value="chinaman">Wrist-spin (Chinaman)</option>
                </select>
              </div>
            </div>
          )}

          {error && <div className="alert-error" role="alert">{error}</div>}
          {savedMsg && <div className="badge badge-green" role="status">{savedMsg}</div>}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Profile'}
            </button>
            <button type="button" className="btn btn-outline" onClick={logout}>
              Logout
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
