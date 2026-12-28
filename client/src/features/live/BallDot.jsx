import { BALL_TONES } from '../scoring/ball.js';

// One ball, such as 4, W or 2nb. The label is read out by the text beside it.
export function BallDot({ label, className = '' }) {
  return (
    <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-full font-extrabold tabular-nums ${label.length > 2 ? 'text-xs' : 'text-sm'} ${BALL_TONES[label] ?? 'bg-primary-100 text-ink-950'} ${className}`}>
      {label}
    </span>
  );
}
