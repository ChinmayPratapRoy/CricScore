import { useEffect, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.js';

const TITLE_LETTERS = 'CricScore'.split('');
const CROWD_LIGHTS = Array.from({ length: 14 }, (_, i) => i);

export default function SplashScreen({ onDone }) {
  const reducedMotion = useReducedMotion();
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeDelay = reducedMotion ? 1200 : 2950;
    const endDelay = reducedMotion ? 1300 : 3400;
    const t1 = setTimeout(() => setFading(true), fadeDelay);
    const t2 = setTimeout(() => onDone(), endDelay);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone, reducedMotion]);

  return (
    <div
      className={`splash-screen ${fading ? 'fading' : ''}`}
      role="dialog"
      aria-label="CricScore welcome"
    >
      <div className="splash-floodlight left" aria-hidden="true" />
      <div className="splash-floodlight right" aria-hidden="true" />
      <div className="splash-beam left" aria-hidden="true" />
      <div className="splash-beam right" aria-hidden="true" />

      <div className="crowd-lights" aria-hidden="true">
        {CROWD_LIGHTS.map((idx) => (
          <span
            key={idx}
            className="crowd-dot"
            style={{
              left: `${6 + idx * 6.8}%`,
              animationDelay: `${(idx % 5) * 0.28}s`,
            }}
          />
        ))}
      </div>

      <svg className="splash-stadium-arc" viewBox="0 0 1200 280" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 280 Q600 16 1200 280 Z" fill="rgba(255,255,255,0.04)" />
        <path d="M80 280 Q600 68 1120 280" fill="none" stroke="rgba(250,204,21,0.28)" strokeWidth="2.5" strokeDasharray="10 8" />
        <polygon points="480,280 545,165 655,165 720,280" fill="rgba(250,204,21,0.08)" />
        <line x1="510" y1="224" x2="690" y2="224" stroke="rgba(255,255,255,0.42)" strokeWidth="2.5" />
      </svg>

      <div className="splash-top-pill" aria-hidden="true">
        <span className="live-dot-pulse" />
        MATCHDAY BROADCAST
      </div>

      <button type="button" className="splash-skip" onClick={onDone}>
        Skip
      </button>

      <div className="splash-stage">
        <div className="splash-glow" aria-hidden="true" />
        <div className="splash-ring" aria-hidden="true" />
        <div className="splash-ring splash-ring-outer" aria-hidden="true" />

        <div className="ball-drop-zone" aria-hidden="true">
          <div className="stumps-group">
            <span className="stump" />
            <span className="stump" />
            <span className="stump" />
            <span className="bail bail-l" />
            <span className="bail bail-r" />
          </div>
          <div className="ball-trail" />
          <div className="cricket-ball" />
          <div className="ball-shadow" />
          <div className="ball-ripple" />
          <div className="ball-ripple ball-ripple-2" />
          <span className="pitch-spark s1" />
          <span className="pitch-spark s2" />
          <span className="pitch-spark s3" />
          <span className="pitch-spark s4" />
        </div>

        <h1 className="splash-title" aria-label="CricScore">
          {TITLE_LETTERS.map((ch, idx) => (
            <span
              key={`${ch}-${idx}`}
              className={`splash-letter ${idx >= 4 ? 'accent' : ''}`}
              style={{ animationDelay: `${0.8 + idx * 0.075}s` }}
            >
              {ch}
            </span>
          ))}
        </h1>

        <div className="splash-underline" aria-hidden="true" />
        <p className="splash-tagline">Score every ball. Share every moment.</p>

        <div className="splash-progress" aria-hidden="true">
          <span className="splash-progress-fill" />
        </div>
      </div>
    </div>
  );
}
