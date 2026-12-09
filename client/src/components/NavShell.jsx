import { useAuth } from '../hooks/useAuth.jsx';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import { useTheme } from '../hooks/useTheme.js';
import {
  CricketIcon,
  HistoryIcon,
  LogoutIcon,
  MoonIcon,
  ProfileIcon,
  StatsIcon,
  SunIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './SvgIcons.jsx';

const NAV_ITEMS = [
  { id: 'match', label: 'Match', Icon: CricketIcon },
  { id: 'history', label: 'Match History', mobileLabel: 'History', Icon: HistoryIcon },
  { id: 'stats', label: 'Stats', Icon: StatsIcon },
  { id: 'profile', label: 'Profile', Icon: ProfileIcon },
];

export default function NavShell({
  activeTab,
  onSelectTab,
  muted,
  onToggleMute,
  onOpenAuth,
  children,
}) {
  const { user, isAuthenticated, logout } = useAuth();
  const online = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="app-layout">
      {/* Mobile Top Bar */}
      <header className="mobile-topbar">
        <button
          type="button"
          className="brand-row"
          onClick={() => onSelectTab('match')}
          aria-label="CricScore Match"
        >
          <span className="brand-mark" aria-hidden="true">CS</span>
          <span className="brand-name">CricScore</span>
        </button>

        <div className="topbar-controls">
          <span
            className={`status-badge ${online ? '' : 'offline'}`}
            role="status"
            aria-live="polite"
          >
            <span className="status-dot" aria-hidden="true" />
            {online ? 'Online' : 'Offline'}
          </span>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            aria-pressed={muted}
          >
            {muted ? <VolumeOffIcon /> : <VolumeOnIcon />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </header>

      {/* Desktop Left Sidebar (>=900px) */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div>
          <button
            type="button"
            className="brand-row"
            onClick={() => onSelectTab('match')}
          >
            <span className="brand-mark" aria-hidden="true">CS</span>
            <span>
              <span className="brand-name" style={{ display: 'block' }}>CricScore</span>
              <small style={{ opacity: 0.8, fontSize: '0.72rem' }}>
                {isAuthenticated ? user.name : 'Guest Spectator'}
              </small>
            </span>
          </button>

          <nav className="sidebar-nav">
            {NAV_ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={`sidebar-btn ${activeTab === id ? 'active' : ''}`}
                onClick={() => onSelectTab(id)}
              >
                <Icon />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span className={`status-badge ${online ? '' : 'offline'}`} role="status">
              <span className="status-dot" aria-hidden="true" />
              {online ? 'Online' : 'Offline'}
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="icon-btn"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                aria-pressed={muted}
              >
                {muted ? <VolumeOffIcon /> : <VolumeOnIcon />}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              >
                {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
              </button>
            </div>
          </div>

          {isAuthenticated ? (
            <button type="button" className="sidebar-btn" onClick={logout}>
              <LogoutIcon />
              <span>Logout</span>
            </button>
          ) : (
            <button type="button" className="sidebar-btn" onClick={onOpenAuth}>
              <ProfileIcon />
              <span>Login / Register</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-area" tabIndex={-1}>
        {children}
      </main>

      {/* Mobile Fixed Bottom Nav (<900px) */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ id, label, mobileLabel, Icon }) => (
          <button
            key={id}
            type="button"
            className={`bottom-nav-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => onSelectTab(id)}
          >
            <Icon size={19} />
            <span>{mobileLabel || label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
