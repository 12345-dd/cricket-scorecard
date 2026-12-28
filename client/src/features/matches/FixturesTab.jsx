import { CalendarClock, CalendarPlus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { MATCH_STATUS, TEAM_STATUS } from '@cricket/shared';
import { Button, IconButton } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { DateTile } from '../../components/DateTile.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { request } from '../../lib/api.js';
import { formatTime, plural } from '../../lib/format.js';
import { useAction } from '../../lib/useAction.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { CreateFixturesDialog } from './MatchDialogs.jsx';
import { scoreText } from './score.js';

const ALL = 'all';
const MINE = 'mine';
const STATUS_LABELS = {
  [MATCH_STATUS.TOSS]: 'Ready to start',
  [MATCH_STATUS.LIVE]: 'Live',
  [MATCH_STATUS.COMPLETED]: 'Finished',
};

function noteFor({ status, scorer }, userId) {
  if (status !== MATCH_STATUS.SCHEDULED) return STATUS_LABELS[status];
  if (!scorer) return 'No scorer';
  return scorer.id === userId ? 'You score' : scorer.name;
}

function MatchRow({ match, tournamentId, userId }) {
  const played = [MATCH_STATUS.LIVE, MATCH_STATUS.COMPLETED].includes(match.status);
  // In the order the teams are listed, with a dash for a side yet to bat.
  const scores = ['home', 'away'].map((side) => match.score.find((innings) => innings.side === side)).map((innings) => (innings ? scoreText(innings) : '–'));
  return (
    <li className="border-b border-zinc-200 py-1">
      <Link to={`/tournaments/${tournamentId}/matches/${match.id}`} className="flex h-full items-center gap-3 rounded-lg px-2 hover:bg-primary-50">
        <DateTile date={match.playsOn} icon={CalendarClock} />
        <span className="min-w-0 flex-1 leading-snug font-extrabold text-ink-950">
          <span className="block truncate">{match.home.name}</span>
          <span className="block truncate">
            <span className="font-semibold text-zinc-600">v</span> {match.away.name}
          </span>
        </span>
        <span className="max-w-28 shrink-0 text-right text-sm leading-snug">
          <span className="block font-bold text-ink-950">
            {played ? noteFor(match, userId) : match.startsAt ? formatTime(match.startsAt) : `Match ${match.number}`}
          </span>
          <span className="block truncate text-zinc-600 tabular-nums">{played ? scores.join(', ') : noteFor(match, userId)}</span>
        </span>
      </Link>
    </li>
  );
}

export function FixturesTab({ tournament, teams, isOrganizer, onChanged }) {
  const { user } = useAuth();
  const path = `/tournaments/${tournament.id}/matches`;
  const { data, error, reload } = useResource(path);
  const [filter, setFilter] = useState(ALL);
  const [creating, setCreating] = useState(false);
  const refresh = () => Promise.all([reload(), onChanged()]);
  const clear = useAction(async () => {
    await request('DELETE', path);
    await refresh();
  });

  const matches = data?.matches;
  const shown = useMemo(
    () =>
      (matches ?? []).filter(
        ({ home, away, scorer }) =>
          filter === ALL || (filter === MINE ? scorer?.id === user.id : [home.id, away.id].includes(filter)),
      ),
    [matches, filter, user.id],
  );
  // Open the list at the next match to be played.
  const next = shown.findIndex(({ status }) => status !== MATCH_STATUS.COMPLETED);
  const reveal = useMemo(() => ({ index: Math.max(0, next) }), [next]);

  if (!matches) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;

  const approved = teams.filter(({ status }) => status === TEAM_STATUS.APPROVED);
  const missing = Math.max(0, (approved.length * (approved.length - 1)) / 2 - matches.length);
  const unplayed = matches.filter(({ status }) => status === MATCH_STATUS.SCHEDULED).length;
  const dialog = creating && (
    <CreateFixturesDialog path={path} tournament={tournament} missing={missing} isFirst={matches.length === 0} onSaved={refresh} onClose={() => setCreating(false)} />
  );

  if (matches.length === 0) {
    return (
      <Card aria-label="Fixtures" className="flex flex-1 flex-col items-center justify-center text-center">
        <CalendarClock size={40} aria-hidden="true" className="text-primary-600 max-sm:hidden" />
        <h2 className="mt-3 text-lg font-extrabold text-ink-950">No fixtures yet</h2>
        <p className="mt-1 max-w-sm text-zinc-600">
          {!isOrganizer && 'The organizer hasn’t made the fixtures yet.'}
          {isOrganizer && missing === 0 && 'Approve at least 2 teams, then create the fixtures here.'}
          {isOrganizer && missing > 0 && `Every team plays the others once. That’s ${plural(missing, 'match', 'matches')} for ${approved.length} teams.`}
        </p>
        {isOrganizer && missing > 0 && (
          <Button onClick={() => setCreating(true)} className="mt-4">
            Create fixtures
          </Button>
        )}
        {dialog}
      </Card>
    );
  }

  return (
    <Card aria-label="Fixtures" className="flex min-h-0 flex-1 flex-col">
      <div className="mb-1 flex items-center gap-2">
        <select
          aria-label="Show matches for"
          value={filter}
          onChange={({ target }) => setFilter(target.value)}
          className="h-11 min-w-0 rounded-control border border-primary-200 bg-primary-50/60 px-3 font-semibold"
        >
          <option value={ALL}>All matches</option>
          {matches.some(({ scorer }) => scorer?.id === user.id) && <option value={MINE}>Matches I score</option>}
          {approved.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {isOrganizer && (
          <div className="ml-auto flex shrink-0 gap-2">
            {missing > 0 && (
              <Button onClick={() => setCreating(true)} className="px-3.5">
                <CalendarPlus size={18} aria-hidden="true" />
                Add {missing}
              </Button>
            )}
            {unplayed > 0 && (
              <IconButton
                icon={Trash2}
                label="Delete fixtures"
                variant="danger"
                disabled={clear.busy}
                onClick={() =>
                  window.confirm(`Delete ${plural(unplayed, 'match', 'matches')} without a toss, with their days and scorers? This can’t be undone.`) && clear.run()
                }
              />
            )}
          </div>
        )}
      </div>
      <FormError>{(clear.error ?? error)?.message}</FormError>
      {shown.length === 0 && <p className="px-2 py-3 text-zinc-600">No matches to show</p>}
      <PagedList
        key={filter}
        label="Matches"
        items={shown}
        row={4.25}
        column={25}
        reveal={reveal}
        renderItem={(match) => <MatchRow key={match.id} match={match} tournamentId={tournament.id} userId={user.id} />}
      />
      {dialog}
    </Card>
  );
}
