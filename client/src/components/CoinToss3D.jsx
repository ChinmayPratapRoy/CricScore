import { useReducedMotion } from '../hooks/useReducedMotion.js';

export default function CoinToss3D({ result, flipping, flipKey }) {
  const reducedMotion = useReducedMotion();

  const stateClass =
    flipping && !reducedMotion
      ? 'coin-flipping'
      : result === 'tails'
        ? 'coin-land-tails'
        : 'coin-land-heads';

  return (
    <div className="coin-stage" aria-live="polite">
      <div key={flipKey} className={`coin-3d ${stateClass} ${reducedMotion ? 'coin-reduced' : ''}`}>
        <div className="coin-face coin-front">
          <span className="coin-ring" />
          <span className="coin-label score-num">H</span>
          <span className="coin-sub">HEADS</span>
        </div>
        <div className="coin-face coin-back">
          <span className="coin-ring" />
          <span className="coin-label score-num">T</span>
          <span className="coin-sub">TAILS</span>
        </div>
      </div>
    </div>
  );
}
