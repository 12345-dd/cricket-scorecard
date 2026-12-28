import { initials } from '../lib/initials.js';

// A player's initials on their team's colour. look: from teamLook. className sets the size.
export function PlayerBadge({ name, look, className = 'size-7 text-xs' }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-extrabold text-white ${className}`}
      style={{ background: `linear-gradient(135deg, ${look.colour}, ${look.deep})` }}
    >
      {initials(name)}
    </span>
  );
}
