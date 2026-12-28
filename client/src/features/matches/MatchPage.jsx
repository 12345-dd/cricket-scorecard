import { Coins, Pencil, SquarePen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { MATCH_STATUS, TOSS_DECISION } from '@cricket/shared';
import { Button, buttonClass, IconButton } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Hero } from '../../components/Hero.jsx';
import { Page } from '../../components/Page.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { request } from '../../lib/api.js';
import { matchTime } from '../../lib/format.js';
import { useAction } from '../../lib/useAction.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { EditMatchDialog } from './MatchDialogs.jsx';
import { resultText, scoreLine } from './score.js';
import { TossForm } from './TossForm.jsx';

const { SCHEDULED, TOSS, LIVE } = MATCH_STATUS;

function tossSummary({ toss, home, away }) {
  if (!toss) return 'Toss not done yet';
  const winner = toss.winner === 'home' ? home : away;
  return `${winner.shortName} won the toss and chose to ${toss.decision === TOSS_DECISION.BAT ? 'bat' : 'bowl'}`;
}

function headline(match) {
  if (match.result) return resultText(match.result, match);
  if (match.status !== LIVE) return tossSummary(match);
  return scoreLine(match);
}

function subline(match) {
  if (match.result) return scoreLine(match);
  return match.scorer ? `Scorer: ${match.scorer.name}` : 'No scorer yet';
}

function Sides({ match }) {
  const [side, setSide] = useState('home');
  const picked = match.sides[side].length > 0;
  const players = picked ? match.sides[side] : match.squads[side];

  return (
    <Card aria-label="Players" className="flex min-h-0 flex-1 flex-col">
      <div className="mb-1 flex items-center justify-between gap-3">
        <Tabs
          label="Team"
          tone="card"
          items={[
            { key: 'home', label: match.home.shortName },
            { key: 'away', label: match.away.shortName },
          ]}
          value={side}
          onChange={setSide}
        />
        <p className="text-sm font-semibold text-zinc-600">
          {picked ? 'Playing' : 'Squad'} ({players.length})
        </p>
      </div>
      {players.length === 0 && <p className="py-3 text-zinc-600">No players yet</p>}
      <PagedList
        key={side}
        label={`${match[side].name} players`}
        items={players}
        row={3}
        column={15}
        renderItem={({ id, name }, index) => (
          <li key={id} className="flex items-center gap-3 border-b border-zinc-200">
            <span className="w-6 text-right font-bold text-primary-700 tabular-nums">{index + 1}</span>
            <span className="min-w-0 truncate font-semibold">{name}</span>
          </li>
        )}
      />
    </Card>
  );
}

export function MatchPage() {
  const { tournamentId, matchId } = useParams();
  const navigate = useNavigate();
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
      <Hero
        wrap
        title={`${match.home.name} v ${match.away.name}`}
        detail={matchTime(match)}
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
      />
      <FormError>{(openEdit.error ?? remove.error ?? error)?.message}</FormError>
      <Card aria-label="Toss and score" className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-extrabold text-ink-950 tabular-nums">{headline(match)}</p>
          <p className={`truncate text-sm text-zinc-600 tabular-nums ${match.toss && !match.result ? 'max-sm:short:hidden' : ''}`}>{subline(match)}</p>
        </div>
        {match.canScore && (
          <div className="flex shrink-0 gap-2">
            {beforeFirstBall && !match.toss && <Button onClick={() => setMode('toss')}>Start toss</Button>}
            {beforeFirstBall && match.toss && <IconButton icon={Coins} label="Change the toss or sides" onClick={() => setMode('toss')} />}
            {match.toss && !match.result && (
              <Link to={`${path}/score`} className={`${buttonClass()} max-sm:px-3.5`}>
                {match.status === LIVE ? 'Keep scoring' : 'Start scoring'}
              </Link>
            )}
            {match.result && <IconButton icon={SquarePen} label="Correct the score" onClick={() => navigate(`${path}/score`)} />}
          </div>
        )}
      </Card>
      <Sides match={match} />
      {mode === 'edit' && (
        <EditMatchDialog match={match} path={path} scorers={scorers} onSaved={reload} onClose={() => setMode(null)} />
      )}
    </Page>
  );
}
