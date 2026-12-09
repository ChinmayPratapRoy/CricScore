import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth.jsx';
import SplashScreen from './components/SplashScreen.jsx';
import NavShell from './components/NavShell.jsx';
import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import CreateMatchPage from './pages/CreateMatchPage.jsx';
import MatchLobbyPage from './pages/MatchLobbyPage.jsx';
import TossPage from './pages/TossPage.jsx';
import LiveMatchPage from './pages/LiveMatchPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import StatsPage from './pages/StatsPage.jsx';

const MUTE_KEY = 'cricscore_muted';

function getInitialMatchCode() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('match');
  return raw ? raw.trim().toUpperCase() : null;
}

function AppContent() {
  const { loading, isAuthenticated, guest } = useAuth();
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState('match');
  const [matchCode, setMatchCode] = useState(getInitialMatchCode);
  const [matchSubView, setMatchSubView] = useState('lobby'); // 'lobby' | 'toss' | 'live'
  const [keepLobby, setKeepLobby] = useState(false);
  const [creatingMatch, setCreatingMatch] = useState(false);
  const [openInEditMode, setOpenInEditMode] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPopState = () => {
      setMatchCode(getInitialMatchCode());
      setMatchSubView('lobby');
      setKeepLobby(false);
      setCreatingMatch(false);
      setOpenInEditMode(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function openMatchCode(code, editMode = false) {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('match', code);
    } else {
      url.searchParams.delete('match');
    }
    window.history.pushState({}, '', url.toString());
    setCreatingMatch(false);
    setOpenInEditMode(editMode);
    setKeepLobby(false);
    setMatchSubView('lobby');
    setMatchCode(code);
    setActiveTab('match');
  }

  function handleSelectTab(tab) {
    setActiveTab(tab);
    if (tab !== 'match') {
      setCreatingMatch(false);
    }
  }

  if (showSplash) {
    return <SplashScreen onDone={handleSplashDone} />;
  }

  if (loading) {
    return (
      <div className="auth-shell">
        <div className="card auth-card" style={{ textAlign: 'center' }}>
          <p className="card-subtitle">Loading CricScore…</p>
        </div>
      </div>
    );
  }

  // Arriving via join link (/?match=CODE) skips login screen and goes straight to the match
  if (matchCode && activeTab === 'match' && !showAuthModal) {
    return (
      <NavShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        muted={muted}
        onToggleMute={toggleMute}
        onOpenAuth={() => setShowAuthModal(true)}
      >
        {matchSubView === 'toss' && (
          <TossPage
            matchCode={matchCode}
            onBackToLobby={() => {
              setKeepLobby(true);
              setMatchSubView('lobby');
            }}
            onGoToScoring={() => {
              setKeepLobby(false);
              setMatchSubView('live');
            }}
          />
        )}
        {matchSubView === 'live' && (
          <LiveMatchPage
            matchCode={matchCode}
            muted={muted}
            onBackHome={() => openMatchCode(null)}
            onBackToLobby={() => {
              setKeepLobby(true);
              setMatchSubView('lobby');
            }}
          />
        )}
        {matchSubView === 'lobby' && (
          <MatchLobbyPage
            key={`${matchCode}-${openInEditMode}`}
            matchCode={matchCode}
            initialEdit={openInEditMode}
            keepLobby={keepLobby}
            onOpenToss={() => setMatchSubView('toss')}
            onGoToScoring={() => {
              setKeepLobby(false);
              setMatchSubView('live');
            }}
            onBack={() => openMatchCode(null)}
          />
        )}
      </NavShell>
    );
  }

  if ((!isAuthenticated && !guest) || showAuthModal) {
    return <AuthPage onSuccess={() => setShowAuthModal(false)} />;
  }

  return (
    <NavShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      muted={muted}
      onToggleMute={toggleMute}
      onOpenAuth={() => setShowAuthModal(true)}
    >
      {activeTab === 'match' && creatingMatch && (
        <CreateMatchPage
          onBack={() => setCreatingMatch(false)}
          onOpenLobby={(code) => openMatchCode(code, false)}
        />
      )}
      {activeTab === 'match' && !creatingMatch && (
        <HomePage
          onOpenMatchCode={(code) => openMatchCode(code, false)}
          onStartCreateMatch={() => setCreatingMatch(true)}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}
      {activeTab === 'history' && (
        <HistoryPage onOpenMatch={(code, editMode) => openMatchCode(code, editMode)} />
      )}
      {activeTab === 'stats' && <StatsPage />}
      {activeTab === 'profile' && <ProfilePage onOpenAuth={() => setShowAuthModal(true)} />}
    </NavShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
