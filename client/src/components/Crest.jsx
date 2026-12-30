import { useId } from 'react';
import { teamLook } from '../lib/teamLook.js';
import { splitCharacters } from './PlateText.jsx';

export const SHIELD = 'M3 4.5Q12 5.5 20 1.5Q28 5.5 37 4.5V24Q37 38 20 45Q3 38 3 24Z';
const PATTERNS = {
  sash: 'M-2 36L36 -2H48V8L8 48H-2Z',
  halves: 'M20 0H40V46H20Z',
  hoops: 'M0 9H40V17H0ZM0 28H40V36H0Z',
  chevron: 'M0 34L20 20L40 34V48H0Z',
};
// Up to four letters have to fit across the shield.
const TEXT_SIZE = { 1: 17, 2: 15.5, 3: 12.5, 4: 10 };

// A team's shield. className sets the size. opponent: see teamLook.
export function Crest({ team, opponent, className = 'h-10' }) {
  const clip = useId();
  const { colour, deep, pattern } = teamLook(team, opponent);
  return (
    <svg viewBox="0 0 40 46.5" aria-hidden="true" className={`aspect-[40/46.5] shrink-0 drop-shadow-sm ${className}`}>
      <clipPath id={clip}>
        <path d={SHIELD} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d={SHIELD} style={{ fill: colour }} />
        <path d={PATTERNS[pattern]} style={{ fill: deep }} />
      </g>
      <path d={SHIELD} fill="none" stroke="white" strokeWidth="1.75" strokeLinejoin="round" />
      <text x="20" y="23" textAnchor="middle" dominantBaseline="central" fill="white" fontSize={TEXT_SIZE[splitCharacters(team.shortName).length] ?? 10} fontWeight="800">
        {team.shortName}
      </text>
    </svg>
  );
}
