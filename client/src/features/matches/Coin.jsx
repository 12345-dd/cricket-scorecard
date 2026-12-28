import { useId } from 'react';
import { RoleIcon } from '../../components/PlayerRole.jsx';

export const FACE = Object.freeze({ HEADS: 'HEADS', TAILS: 'TAILS' });
export const FACE_LABELS = { [FACE.HEADS]: 'Heads', [FACE.TAILS]: 'Tails' };

// Heads: the stumps. Tails: a bat. className sets the size.
export function CoinFace({ face, className = 'size-full' }) {
  const shine = useId();
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="[stop-color:var(--highlight-300)]" />
          <stop offset=".5" className="[stop-color:var(--highlight-400)]" />
          <stop offset="1" className="[stop-color:var(--coin-dark)]" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="50" className="fill-(--coin-dark)" />
      <circle cx="50" cy="50" r="47" fill={`url(#${shine})`} />
      <circle cx="50" cy="50" r="41" fill="none" strokeWidth="2.5" strokeDasharray="0.5 4.65" strokeLinecap="round" className="stroke-(--coin-dark)" />
      <g className="text-(--coin-ink)">
        {face === FACE.HEADS ? (
          <g stroke="currentColor" strokeLinecap="round">
            <path d="M38 31v31M50 31v31M62 31v31" strokeWidth="5.5" />
            <path d="M37 23.5h11M52 23.5h11" strokeWidth="4.5" />
          </g>
        ) : (
          <svg x="28" y="17" width="46" height="46">
            <RoleIcon role="BATTER" className="size-full" />
          </svg>
        )}
        <text x="50" y="79" textAnchor="middle" fontSize="11.5" fontWeight="800" letterSpacing="1" fill="currentColor">
          {FACE_LABELS[face].toUpperCase()}
        </text>
      </g>
    </svg>
  );
}

// Thin discs between the faces give the coin an edge as it turns.
const EDGE = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

// phase: 'ready' | 'rising' | 'calling' | 'falling' | 'landed'. It needs a parent with [container-type:size].
export function Coin({ phase, face }) {
  return (
    <div className="coin" data-phase={phase} data-face={face}>
      <div className="coin-shadow" />
      <div className="coin-flight">
        <div className="coin-spin">
          {EDGE.map((depth) => (
            <span key={depth} className="coin-edge" style={{ transform: `translateZ(${depth}px)` }} />
          ))}
          <span className="coin-face [transform:translateZ(5px)]">
            <CoinFace face={FACE.HEADS} />
          </span>
          <span className="coin-face [transform:rotateX(180deg)_translateZ(5px)]">
            <CoinFace face={FACE.TAILS} />
          </span>
        </div>
      </div>
    </div>
  );
}
