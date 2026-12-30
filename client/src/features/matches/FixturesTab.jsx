import { CalendarClock, CalendarPlus, ChevronDown, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FORMAT, formatPlan, MATCH_STATUS, meetingsText, TEAM_STATUS } from '@cricket/shared';
import { Button, IconButton } from '../../components/Button.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { Stage } from '../../components/Stage.jsx';
import { request } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast, toast } from '../../lib/toast.jsx';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { ChampionPanel } from '../tournaments/ChampionPanel.jsx';
import { CreateFixturesDialog } from './MatchDialogs.jsx';
import { FeaturedMatch } from './FeaturedMatch.jsx';
import { MATCH_CARD, MatchCard } from './MatchCard.jsx';

const ALL = 'all';
const MINE = 'mine';

// What the button is about to make.
function planText(format, missing, teamCount) {
  const made = `That’s ${plural(missing, 'match', 'matches')} for ${teamCount} teams`;
  if (format.type === FORMAT.KNOCKOUT) return `Teams are drawn at random, and winners go through until one is left. ${made}.`;
  const { playoffs } = formatPlan(format, teamCount);
  const league = format.leagueMatches === null ? `Every team plays the others ${meetingsText(format.meetings)}.` : 'Everyone plays as evenly as possible.';
  return `${league} ${made}${playoffs > 0 ? `, then ${plural(playoffs, 'playoff')}` : ''}.`;
}

export function FixturesTab({ tournament, teams, champion, isOrganizer, onChanged }) {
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
  const { missing } = data;
  const isKnockout = tournament.format.type === FORMAT.KNOCKOUT;
  const begun = matches.some(({ status }) => status !== MATCH_STATUS.SCHEDULED);
  // Playoffs come and go with the league. A knockout can only be deleted whole.
  const unplayed = isKnockout && begun ? 0 : matches.filter(({ status, stage }) => status === MATCH_STATUS.SCHEDULED && (isKnockout || !stage)).length;
  // What is on now, or next, or the last one played.
  const featured = matches.find(({ status }) => status === MATCH_STATUS.LIVE) ?? matches.find(({ status }) => status !== MATCH_STATUS.COMPLETED) ?? matches.at(-1);
  const dialog = creating && (
    <CreateFixturesDialog path={path} tournament={tournament} missing={missing} isFirst={matches.length === 0} onSaved={refresh} onClose={() => setCreating(false)} />
  );

  if (matches.length === 0) {
    return (
      <>
        <Stage as="section" aria-label="Fixtures" className="flex-1 gap-2 px-5 py-4">
          <CalendarClock size={44} strokeWidth={1.75} aria-hidden="true" className="text-highlight-400 short:hidden" />
          <h2 className="font-display text-3xl leading-tight font-black short:text-2xl">No fixtures yet</h2>
          <p className="max-w-sm text-zinc-200">
            {!isOrganizer && 'The organizer hasn’t made the fixtures yet.'}
            {isOrganizer && missing === 0 && 'Approve at least 2 teams, then create the fixtures here.'}
            {isOrganizer && missing > 0 && planText(tournament.format, missing, approved.length)}
          </p>
          {isOrganizer && missing > 0 && (
            <Button variant="accent" onClick={() => setCreating(true)} className="mt-3">
              {isKnockout ? 'Make the draw' : 'Create fixtures'}
            </Button>
          )}
        </Stage>
        {dialog}
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 xl:flex-row xl:gap-4">
      {champion ? (
        <ChampionPanel champion={champion} detail={tournament.name} />
      ) : (
        <FeaturedMatch match={featured} tournamentId={tournament.id} userId={user.id} className="w-full shrink-0 xl:w-84 2xl:w-100" />
      )}
      <section aria-label="Fixtures" className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 max-w-full">
            <select
              aria-label="Show matches for"
              value={filter}
              onChange={({ target }) => setFilter(target.value)}
              className="h-10 w-full min-w-44 appearance-none rounded-control bg-white py-2 pr-9 pl-3.5 text-sm font-semibold text-ink-950 shadow-card ring-1 ring-primary-200 ring-inset transition-colors hover:ring-primary-400 focus:ring-2 focus:ring-primary-500 focus:outline-none"
            >
              <option value={ALL}>All matches</option>
              {matches.some(({ scorer }) => scorer?.id === user.id) && <option value={MINE}>Matches I score</option>}
              {approved.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-zinc-500" />
          </div>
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
                  onClick={async () => {
                    const msg = isKnockout
                      ? 'Delete the draw and all its matches? This can’t be undone.'
                      : `Delete ${plural(unplayed, 'match', 'matches')} without a toss, with their days and scorers? This can’t be undone.`;
                    if (await confirmToast(msg, { confirmLabel: 'Delete' })) {
                      await clear.run();
                      toast.success('Fixtures deleted');
                    }
                  }}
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
          {...MATCH_CARD}
          reveal={reveal}
          renderItem={(match) => <MatchCard key={match.id} match={match} tournamentId={tournament.id} userId={user.id} />}
        />
      </section>
      {dialog}
    </div>
  );
}
