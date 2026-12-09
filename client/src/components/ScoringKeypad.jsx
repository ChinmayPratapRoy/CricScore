import { useState } from 'react';

export default function ScoringKeypad({
  disabled,
  canUndo,
  busy,
  onRecordRun,
  onOpenWide,
  onOpenBye,
  onOpenLegBye,
  onOpenWicket,
  onUndo,
}) {
  const [noBallMode, setNoBallMode] = useState(false);

  function handleRunTap(runs) {
    if (noBallMode) {
      setNoBallMode(false);
      onRecordRun({ extraType: 'noball', extraRuns: 1, runsOffBat: runs });
    } else {
      onRecordRun({ extraType: 'none', extraRuns: 0, runsOffBat: runs });
    }
  }

  function handleWicketTap() {
    const isNb = noBallMode;
    setNoBallMode(false);
    onOpenWicket({ onNoBall: isNb });
  }

  return (
    <div className="stack" style={{ gap: '10px' }}>
      {noBallMode && (
        <div className="prompt-banner" role="status">
          <strong>NO BALL (+1) active — Tap runs off bat (0,1,2,3,4,6) or Run Out</strong>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setNoBallMode(false)}>
            Cancel
          </button>
        </div>
      )}

      <div className="keypad-grid">
        <button type="button" className="key-btn" disabled={disabled || busy} onClick={() => handleRunTap(0)}>
          0
        </button>
        <button type="button" className="key-btn" disabled={disabled || busy} onClick={() => handleRunTap(1)}>
          1
        </button>
        <button type="button" className="key-btn" disabled={disabled || busy} onClick={() => handleRunTap(2)}>
          2
        </button>
        <button type="button" className="key-btn" disabled={disabled || busy} onClick={() => handleRunTap(3)}>
          3
        </button>

        <button
          type="button"
          className="key-btn key-four"
          disabled={disabled || busy}
          onClick={() => handleRunTap(4)}
        >
          4
        </button>
        <button
          type="button"
          className="key-btn key-six"
          disabled={disabled || busy}
          onClick={() => handleRunTap(6)}
        >
          6
        </button>
        <button
          type="button"
          className="key-btn key-extra"
          disabled={disabled || busy || noBallMode}
          onClick={onOpenWide}
        >
          Wide
        </button>
        <button
          type="button"
          className={`key-btn key-extra ${noBallMode ? 'key-active-nb' : ''}`}
          disabled={disabled || busy}
          onClick={() => setNoBallMode((prev) => !prev)}
        >
          No ball
        </button>

        <button
          type="button"
          className="key-btn key-extra"
          disabled={disabled || busy || noBallMode}
          onClick={onOpenBye}
        >
          Bye
        </button>
        <button
          type="button"
          className="key-btn key-extra"
          disabled={disabled || busy || noBallMode}
          onClick={onOpenLegBye}
        >
          Leg bye
        </button>
        <button
          type="button"
          className="key-btn key-wicket"
          disabled={disabled || busy}
          onClick={handleWicketTap}
        >
          Wicket
        </button>
        <button
          type="button"
          className="key-btn key-undo"
          disabled={!canUndo || busy}
          onClick={() => {
            setNoBallMode(false);
            onUndo();
          }}
        >
          Undo
        </button>
      </div>
    </div>
  );
}
