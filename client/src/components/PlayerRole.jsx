import { PLAYER_ROLE } from '@cricket/shared';

const { BATTER, BOWLER, ALL_ROUNDER, KEEPER } = PLAYER_ROLE;
export const ROLE_LABELS = { [BATTER]: 'Batter', [BOWLER]: 'Bowler', [ALL_ROUNDER]: 'All-rounder', [KEEPER]: 'Wicketkeeper' };

const Bat = (props) => (
  <g transform="rotate(42 12 12)" {...props}>
    <path d="M12 1.500v6.500" />
    <path d="M9.500 8h5v11.500a2.500 2.500 0 0 1-5 0z" />
  </g>
);
const Ball = (props) => (
  <g {...props}>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M9 4.500c2.300 4.600 2.300 10.400 0 15M15 4.500c-2.300 4.600-2.300 10.400 0 15" />
  </g>
);
const SHAPES = {
  [BATTER]: <Bat />,
  [BOWLER]: <Ball />,
  [ALL_ROUNDER]: (
    <>
      <g transform="translate(-2 -2) scale(.95)">
        <Bat />
      </g>
      <g transform="translate(12.500 12.500) scale(.45)">
        <Ball strokeWidth="4" />
      </g>
    </>
  ),
  [KEEPER]: (
    <path d="M7 21v-4c-2-1.500-3-3.500-3-6V8a1.500 1.500 0 0 1 3 0V5.500a1.500 1.500 0 0 1 3 0V4a1.500 1.500 0 0 1 3 0v1.500a1.500 1.500 0 0 1 3 0V11l1.600-1.700a1.600 1.600 0 0 1 2.300 2.200L16.500 15c-.9 1.100-1.500 1.800-1.500 3v3z" />
  ),
};

export function RoleIcon({ role, className = 'size-5' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {SHAPES[role]}
    </svg>
  );
}

export function CaptainBadge() {
  return (
    <span title="Captain" className="grid size-5 shrink-0 place-items-center rounded-full bg-highlight-400 text-xs font-extrabold text-ink-950">
      <span aria-hidden="true">C</span>
      <span className="sr-only">, captain</span>
    </span>
  );
}

// What a player does, beside their name.
export function PlayerMarks({ player: { role, isCaptain }, className = '' }) {
  if (!role && !isCaptain) return null;
  return (
    <span className={`flex shrink-0 items-center gap-1.5 ${className}`}>
      {isCaptain && <CaptainBadge />}
      {role && (
        <span title={ROLE_LABELS[role]}>
          <RoleIcon role={role} className="size-4.5" />
          <span className="sr-only">, {ROLE_LABELS[role].toLowerCase()}</span>
        </span>
      )}
    </span>
  );
}
