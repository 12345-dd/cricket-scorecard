import { Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { ROLE } from '@cricket/shared';
import { buttonClass } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { DateTile } from '../../components/DateTile.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { plural } from '../../lib/format.js';
import { StatusBadge } from '../teams/StatusBadge.jsx';

function progressText({ matchCount, playedCount }) {
  if (matchCount === 0) return 'No fixtures yet';
  if (playedCount === matchCount) return 'All matches played';
  return `${playedCount} of ${plural(matchCount, 'match', 'matches')} played`;
}

function TournamentCard({ tournament }) {
  const { id, name, venue, startsOn, roles, myTeam, teamCount, matchCount, playedCount, champion } = tournament;
  const part =
    (roles.includes(ROLE.ORGANIZER) && 'You organise this') || (roles.includes(ROLE.SCORER) && 'You score matches here');
  return (
    <li className="[container-type:size] py-1.5">
      <Link to={`/tournaments/${id}`} className="flex h-full flex-col justify-between rounded-2xl bg-white px-3.5 py-3 shadow-card ring-1 ring-ink-950/5 transition-shadow hover:ring-2 hover:ring-primary-500">
        <span className="flex items-center gap-3">
          <DateTile date={startsOn} icon={Trophy} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg leading-snug font-extrabold text-ink-950">{name}</span>
            <span className="block truncate text-sm text-zinc-600">{[part, myTeam?.name, venue].filter(Boolean).join(', ')}</span>
          </span>
          {myTeam && <StatusBadge status={myTeam.status} />}
        </span>
        <span className="block">
          <span className="flex justify-between gap-3 text-sm font-semibold text-zinc-600 tabular-nums">
            {champion ? (
              <span className="flex min-w-0 items-center gap-1.5 font-extrabold text-ink-950">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-highlight-400">
                  <Trophy size={12} strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span className="truncate">Champions: {champion.name}</span>
              </span>
            ) : (
              <span>{progressText(tournament)}</span>
            )}
            <span className="shrink-0">{plural(teamCount, 'team')}</span>
          </span>
          <span aria-hidden="true" className="mt-1.5 block h-2 overflow-hidden rounded-full bg-primary-100">
            <span className="block h-full rounded-full bg-highlight-400" style={{ width: `${matchCount > 0 ? (playedCount / matchCount) * 100 : 0}%` }} />
          </span>
        </span>
      </Link>
    </li>
  );
}

export function TournamentList({ tournaments }) {
  if (tournaments.length === 0) {
    return (
      <Card aria-label="Your tournaments" className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="grid size-18 place-items-center rounded-full bg-primary-100 max-sm:hidden">
          <Trophy size={34} aria-hidden="true" className="text-primary-600" />
        </span>
        <h3 className="mt-3 text-lg font-extrabold text-ink-950">No tournaments yet</h3>
        <p className="mt-1 max-w-sm text-zinc-600">
          Create one, or open the invite link an organizer sent you to enter a team.
        </p>
        <Link to="/tournaments/new" className={`mt-4 ${buttonClass()}`}>
          Create a tournament
        </Link>
      </Card>
    );
  }
  return (
    <PagedList
      label="Tournaments"
      items={tournaments}
      row={8.5}
      maxRow={10}
      column={20}
      cards
      renderItem={(tournament) => <TournamentCard key={tournament.id} tournament={tournament} />}
    />
  );
}
