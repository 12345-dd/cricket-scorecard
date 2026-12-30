import { Check } from 'lucide-react';
import { TEAM_STATUS } from '@cricket/shared';
import { Crest } from '../../components/Crest.jsx';
import { teamLook } from '../../lib/teamLook.js';
import { StatusBadge } from './StatusBadge.jsx';

const RADIUS = 17;
const ROUND = 2 * Math.PI * RADIUS;

// How much of the side is filled: a ring that closes as players join.
function SquadRing({ count, wanted }) {
  const isFull = count >= wanted;
  return (
    <span className="relative grid size-12 shrink-0 place-items-center">
      <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" strokeWidth="3.5" className="absolute inset-0 -rotate-90">
        <circle cx="20" cy="20" r={RADIUS} className="stroke-white/25" />
        {count > 0 && <circle cx="20" cy="20" r={RADIUS} strokeLinecap="round" strokeDasharray={`${Math.min(1, count / wanted) * ROUND} ${ROUND}`} className="stroke-highlight-400" />}
      </svg>
      {isFull && <Check size={20} strokeWidth={3} aria-hidden="true" className="text-highlight-400" />}
      <span className={isFull ? 'sr-only' : 'text-[13px] font-extrabold tabular-nums'}>
        <span aria-hidden="true">
          {count}/{wanted}
        </span>
        <span className="sr-only">
          , {count} of {wanted} players
        </span>
      </span>
    </span>
  );
}

// A team in its own colours. Opens its squad.
export function TeamCard({ team, playersPerSide, selected, onOpen }) {
  const look = teamLook(team);
  const leader = team.players.find(({ isCaptain }) => isCaptain)?.name ?? team.captainName;
  const extra = team.players.length - playersPerSide;
  const squad = extra > 0 ? `${playersPerSide} and ${extra} more` : extra === 0 ? 'Full side' : `Needs ${-extra} more`;

  return (
    <li className="py-1">
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={onOpen}
        style={{ '--team': look.colour, '--team-deep': look.deep }}
        className={`on-primary group relative isolate flex h-full w-full items-center gap-3 overflow-hidden rounded-2xl bg-linear-to-r from-(--team) to-(--team-deep) px-3.5 text-left text-white shadow-card transition-shadow hover:shadow-lg ${selected ? 'xl:ring-3 xl:ring-highlight-400 xl:ring-inset' : ''}`}
      >
        <Crest team={team} className="absolute -top-3 right-12 -z-10 h-32 opacity-15" />
        <Crest team={team} className="h-12" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg leading-snug font-extrabold group-hover:underline">{team.name}</span>
          {team.status === TEAM_STATUS.APPROVED ? (
            <span className="block truncate text-sm">{leader ? `Captain ${leader}` : squad}</span>
          ) : (
            <span className="mt-0.5 flex">
              <StatusBadge status={team.status} />
            </span>
          )}
        </span>
        <SquadRing count={team.players.length} wanted={playersPerSide} />
      </button>
    </li>
  );
}
