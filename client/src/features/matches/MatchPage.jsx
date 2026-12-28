import { Coins, Pencil, SquarePen, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { computeMatch, MATCH_STATUS, TOSS_DECISION } from '@cricket/shared';
import { Button, buttonClass, IconButton } from '../../components/Button.jsx';
import { Page } from '../../components/Page.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { MatchBanner } from './MatchBanner.jsx';
import { EditMatchDialog } from './MatchDialogs.jsx';
import { resultText } from './score.js';
import { SideCard } from './SideCard.jsx';
import { TossForm } from './TossForm.jsx';

const { SCHEDULED, TOSS, LIVE } = MATCH_STATUS;

function tossSummary({ toss, home, away }) {
  if (!toss) return 'Toss not done yet';
  const winner = toss.winner === 'home' ? home : away;
  return `${winner.shortName} won the toss and chose to ${toss.decision === TOSS_DECISION.BAT ? 'bat' : 'bowl'}`;
}

function headline(match) {
  if (match.result) return resultText(match.result, match);
  return tossSummary(match);
}

function subline(match) {
  if (match.result) return tossSummary(match);
  return match.scorer ? `Scorer: ${match.scorer.name}` : 'No scorer yet';
}

// What each side did, worked out from the scoring log: { home: { batting, bowling }, away }.
function figuresFrom(match, log) {
  const ids = (side) => match.sides[side].map(({ id }) => id);
  const { innings } = computeMatch({ rules: match.rules, toss: match.toss, sides: { home: ids('home'), away: ids('away') } }, log);
  const figuresOf = (side) => ({
    batting: (innings.find((one) => one.side === side)?.batters ?? []).map((batter) => ({ ...batter, notOut: batter.status !== 'OUT' })),
    bowling: innings.find((one) => one.side !== side)?.bowlers ?? [],
  });
  return { home: figuresOf('home'), away: figuresOf('away') };
}

// Large screens show both teams. Small screens use tabs.
function Sides({ match, path }) {
  const [side, setSide] = useState('home');
  const { data, error } = useResource(match.toss && match.score.length > 0 ? `${path}/events` : null);
  const figures = useMemo(() => (data?.log.length > 0 ? figuresFrom(match, data.log) : null), [match, data]);
  const shownOn = (key) => (side === key ? 'flex' : 'hidden lg:flex');

  return (
    <>
      <FormError>{error?.message}</FormError>
      <Tabs
        label="Team"
        tone="surface"
        items={[
          { key: 'home', label: match.home.shortName },
          { key: 'away', label: match.away.shortName },
        ]}
        value={side}
        onChange={setSide}
        className="lg:hidden"
      />
      <div className="flex min-h-0 flex-1 gap-4">
        <SideCard match={match} side="home" figures={figures?.home} className={shownOn('home')} />
        <SideCard match={match} side="away" figures={figures?.away} className={shownOn('away')} />
      </div>
    </>
  );
}

export function MatchPage() {
  const { tournamentId, matchId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const path = `/tournaments/${tournamentId}/matches/${matchId}`;
  const { data, error, reload } = useResource(path);
  const [mode, setMode] = useState(null);
  const [scorers, setScorers] = useState(null);
  const fixtures = `/tournaments/${tournamentId}?tab=fixtures`;
  const match = data?.match;
  usePageTitle(match ? `${match.home.shortName} v ${match.away.shortName}` : 'Match');

  const openEdit = useAction(async () => {
    const { scoring } = await request('GET', `/tournaments/${tournamentId}`);
    setScorers(scoring.scorers);
    setMode('edit');
  });
  const remove = useAction(async () => {
    await request('DELETE', path);
    navigate(fixtures, { replace: true });
  });

  const back = { to: fixtures, label: 'Back to the fixtures' };
  if (!match) {
    return (
      <Page title="Match" back={back}>
        {error ? <LoadError error={error} onRetry={error.status === 404 ? undefined : reload} /> : <Loading />}
      </Page>
    );
  }

  const beforeFirstBall = [SCHEDULED, TOSS].includes(match.status);
  if (mode === 'toss') {
    return (
      <Page title={`${match.home.shortName} v ${match.away.shortName}`} back={back}>
        <TossForm match={match} path={path} onSaved={reload} onClose={() => setMode(null)} />
      </Page>
    );
  }

  return (
    <Page title={`Match ${match.number}`} hasHero back={back}>
      <MatchBanner
        match={match}
        userId={user.id}
        headline={headline(match)}
        subline={subline(match)}
        aside={
          match.isOrganizer && (
            <div className="flex gap-2">
              <IconButton icon={Pencil} label="Change day, time or scorer" disabled={openEdit.busy} onClick={() => openEdit.run()} />
              {match.status === SCHEDULED && (
                <IconButton
                  icon={Trash2}
                  label="Delete match"
                  variant="danger"
                  disabled={remove.busy}
                  onClick={() => window.confirm('Delete this match from the fixtures?') && remove.run()}
                />
              )}
            </div>
          )
        }
        action={
          match.canScore && (
            <>
              {beforeFirstBall && !match.toss && (
                <Button variant="accent" onClick={() => setMode('toss')}>
                  Start toss
                </Button>
              )}
              {beforeFirstBall && match.toss && <IconButton icon={Coins} label="Change the toss or sides" onClick={() => setMode('toss')} />}
              {match.toss && !match.result && (
                <Link to={`${path}/score`} className={`${buttonClass('accent')} max-sm:px-3.5`}>
                  {match.status === LIVE ? 'Keep scoring' : 'Start scoring'}
                </Link>
              )}
              {match.result && <IconButton icon={SquarePen} label="Correct the score" onClick={() => navigate(`${path}/score`)} />}
            </>
          )
        }
      />
      <FormError>{(openEdit.error ?? remove.error ?? error)?.message}</FormError>
      <Sides match={match} path={path} />
      {mode === 'edit' && (
        <EditMatchDialog match={match} path={path} scorers={scorers} onSaved={reload} onClose={() => setMode(null)} />
      )}
    </Page>
  );
}
