import { ChevronRight, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { ROLE } from '@cricket/shared';
import { buttonClass } from '../../components/Button.jsx';
import { DateTile } from '../../components/DateTile.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { StatusBadge } from '../teams/StatusBadge.jsx';

function TournamentRow({ tournament: { id, name, venue, startsOn, roles, myTeam } }) {
  const part =
    (roles.includes(ROLE.ORGANIZER) && 'You organise this') || (roles.includes(ROLE.SCORER) && 'You score matches here');
  const detail = [part, myTeam?.name, venue].filter(Boolean).join(', ');
  return (
    <li className="border-b border-slate-200 py-1">
      <Link to={`/tournaments/${id}`} className="group flex h-full items-center gap-4 rounded-lg px-2 hover:bg-primary-50">
        <DateTile date={startsOn} icon={Trophy} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg leading-snug font-extrabold text-ink-950">{name}</span>
          <span className="block truncate text-sm text-slate-600">{detail}</span>
        </span>
        {myTeam && <StatusBadge status={myTeam.status} />}
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-primary-600 motion-safe:transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

export function TournamentList({ tournaments }) {
  if (tournaments.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Trophy size={40} aria-hidden="true" className="max-sm:hidden text-primary-600" />
        <h3 className="mt-3 text-lg font-extrabold text-ink-950">No tournaments yet</h3>
        <p className="mt-1 max-w-sm text-slate-600">
          Create one, or open the invite link an organizer sent you to enter a team.
        </p>
        <Link to="/tournaments/new" className={`mt-4 ${buttonClass()}`}>
          Create a tournament
        </Link>
      </div>
    );
  }
  return (
    <PagedList
      label="Tournaments"
      items={tournaments}
      row={4.5}
      column={25}
      renderItem={(tournament) => <TournamentRow key={tournament.id} tournament={tournament} />}
    />
  );
}
