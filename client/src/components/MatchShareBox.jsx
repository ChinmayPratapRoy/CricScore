import { useState } from 'react';

export function buildMatchJoinUrl(matchCode) {
  if (typeof window === 'undefined') return `/?match=${matchCode}`;
  return `${window.location.origin}/?match=${matchCode}`;
}

export default function MatchShareBox({ match, onNextPlayers }) {
  const [copied, setCopied] = useState(false);
  const joinUrl = buildMatchJoinUrl(match.matchCode);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join ${match.settings.teamAName} vs ${match.settings.teamBName} at ${match.venue} on CricScore! Code: ${match.matchCode} ${joinUrl}`
  )}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="share-box stack">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <span className="badge badge-green">Match Code</span>
          <div className="score-num share-code">{match.matchCode}</div>
        </div>
        <span className="badge badge-amber">{match.settings.oversPerInnings} Overs • {match.venue}</span>
      </div>

      <div className="field">
        <label htmlFor={`share-link-${match.matchCode}`}>Shareable Join Link</label>
        <input
          id={`share-link-${match.matchCode}`}
          type="text"
          readOnly
          className="input score-num"
          style={{ fontSize: '0.9rem' }}
          value={joinUrl}
          onFocus={(e) => e.target.select()}
        />
      </div>

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" onClick={handleCopy} style={{ flex: '1 1 140px' }}>
          {copied ? 'Copied!' : 'Copy link'}
        </button>
        <a
          className="btn btn-whatsapp"
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ flex: '1 1 160px' }}
        >
          Share on WhatsApp
        </a>
        {onNextPlayers && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={onNextPlayers}
            style={{ flex: '1 1 160px' }}
          >
            Next: Players →
          </button>
        )}
      </div>
    </div>
  );
}
