import { useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion.js';

let sharedAudioCtx = null;

function playCelebrationAudio(type) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const now = sharedAudioCtx.currentTime;
    const tone = (freq, start, dur, wave = 'triangle', peak = 0.14) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (type === 'four') {
      tone(523.25, 0, 0.15, 'triangle', 0.15);
      tone(659.25, 0.11, 0.24, 'triangle', 0.16);
    } else if (type === 'six') {
      tone(523.25, 0, 0.13, 'sawtooth', 0.1);
      tone(659.25, 0.09, 0.15, 'sawtooth', 0.1);
      tone(783.99, 0.18, 0.26, 'triangle', 0.16);
      tone(1046.5, 0.26, 0.36, 'triangle', 0.15);
    } else if (type === 'wicket') {
      tone(349.23, 0, 0.18, 'sawtooth', 0.14);
      tone(220.0, 0.14, 0.34, 'sawtooth', 0.14);
    } else if (type === 'milestone') {
      tone(587.33, 0, 0.14, 'triangle', 0.14);
      tone(739.99, 0.1, 0.16, 'triangle', 0.14);
      tone(880.0, 0.2, 0.3, 'triangle', 0.16);
    }
  } catch {
    // Ignore restricted audio environments
  }
}

const FOUR_COLORS = ['#16a34a', '#4ade80', '#fde047', '#ffffff'];
const SIX_COLORS = ['#dc2626', '#facc15', '#ffffff', '#22c55e', '#fb923c'];
const WICKET_COLORS = ['#ef4444', '#fde047', '#ffffff', '#f97316', '#38bdf8'];

export default function CelebrationOverlay({ event, muted, onComplete }) {
  const reducedMotion = useReducedMotion();
  const playedIdRef = useRef(null);

  const confettiPieces = useMemo(() => {
    if (!event || reducedMotion) return [];
    const count = event.type === 'six' ? 70 : event.type === 'wicket' ? 56 : 42;
    const palette =
      event.type === 'six'
        ? SIX_COLORS
        : event.type === 'wicket'
          ? WICKET_COLORS
          : FOUR_COLORS;

    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: `${(i * 17 + (i % 7) * 5) % 98}%`,
      color: palette[i % palette.length],
      duration: `${0.95 + (i % 6) * 0.11}s`,
      delay: `${(i % 5) * 0.05}s`,
    }));
  }, [event, reducedMotion]);

  const sparkles = useMemo(() => {
    if (!event || reducedMotion) return [];
    const count = event.type === 'six' ? 28 : 22;
    const palette =
      event.type === 'six'
        ? SIX_COLORS
        : event.type === 'wicket'
          ? WICKET_COLORS
          : FOUR_COLORS;

    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const dist = 110 + (i % 4) * 48;
      return {
        id: i,
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist)}px`,
        color: palette[i % palette.length],
        delay: `${(i % 4) * 0.06}s`,
        size: `${8 + (i % 3) * 4}px`,
      };
    });
  }, [event, reducedMotion]);

  useEffect(() => {
    if (!event) return undefined;

    if (playedIdRef.current !== event.id) {
      playedIdRef.current = event.id;
      if (!muted) playCelebrationAudio(event.type);
    }

    const timer = setTimeout(() => {
      if (onComplete) onComplete();
    }, 1600);
    return () => clearTimeout(timer);
  }, [event, muted, reducedMotion, onComplete]);

  if (!event) return null;

  let title = '';
  let sub = '';
  let bannerClass = 'celeb-banner-four';

  if (event.type === 'four') {
    title = 'FOUR!';
    sub = event.milestone ? `${event.playerName} • ${event.milestone}!` : `${event.playerName || 'Boundary'}`;
    bannerClass = 'celeb-banner-four';
  } else if (event.type === 'six') {
    title = 'SIX!';
    sub = event.milestone ? `${event.playerName} • ${event.milestone}!` : `${event.playerName || 'Maximum!'}`;
    bannerClass = 'celeb-banner-six';
  } else if (event.type === 'wicket') {
    title = 'OUT!';
    const wLabel = (event.label || event.wicketType || 'Wicket').toUpperCase();
    sub = event.hatTrick ? `HAT-TRICK! • ${wLabel}!` : `${wLabel}! • ${event.playerName || ''}`;
    bannerClass = 'celeb-banner-wicket';
  } else if (event.type === 'milestone') {
    title = event.milestone === 100 ? '100!' : '50!';
    sub = `${event.playerName || 'Batter'} ${event.milestone === 100 ? 'Century!' : 'Half Century!'}`;
    bannerClass = 'celeb-banner-milestone';
  }

  return (
    <div className="celeb-overlay" aria-live="polite" aria-atomic="true">
      {!reducedMotion &&
        confettiPieces.map((p) => (
          <span
            key={p.id}
            className="celeb-confetti"
            style={{
              left: p.left,
              backgroundColor: p.color,
              animationDuration: p.duration,
              animationDelay: p.delay,
            }}
            aria-hidden="true"
          />
        ))}

      {!reducedMotion && (
        <div className="celeb-sparkles-center" aria-hidden="true">
          {sparkles.map((s) => (
            <span
              key={s.id}
              className="celeb-sparkle"
              style={{
                '--tx': s.tx,
                '--ty': s.ty,
                backgroundColor: s.color,
                width: s.size,
                height: s.size,
                animationDelay: s.delay,
              }}
            />
          ))}
        </div>
      )}

      <div className={`celeb-banner ${bannerClass}`}>
        <div className="celeb-title score-num">{title}</div>
        <div className="celeb-sub">{sub}</div>
      </div>
    </div>
  );
}
