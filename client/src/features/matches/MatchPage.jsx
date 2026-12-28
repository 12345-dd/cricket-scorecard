import { Coins, Pencil, SquarePen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { FINAL_STAGE, MATCH_STATUS, stageLabel, TOSS_DECISION } from '@cricket/shared';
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
import { Scorecard } from './Scorecard.jsx';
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
  const superOver = match.score.at(-1)?.superOver;
  return superOver ? 'Super over in progress' : tossSummary(match);
}

function subline(match) {
  if (match.stage === FINAL_STAGE && match.result?.winner) return `Champions of ${match.tournament.name}`;
  if (match.result) return tossSummary(match);
  return match.scorer ? `Scorer: ${match.scorer.name}` : 'No scorer yet';
}

// The players of both teams, until play starts. Large screens show both. Small screens use tabs.
function Sides({ match }) {
  const [side, setSide] = useState('home');
  const shownOn = (key) => (side === key ? 'flex' : 'hidden lg:flex');

  return (
    <>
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
        <SideCard match={match} side="home" className={shownOn('home')} />
        <SideCard match={match} side="away" className={shownOn('away')} />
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

  const hasScorecard = Boolean(match.toss) && match.score.length > 0;
  const beforeFirstBall = [SCHEDULED, TOSS].includes(match.status);
  if (mode === 'toss') {
    return (
      <Page title={`${match.home.shortName} v ${match.away.shortName}, sides and toss`} back={back}>
        <TossForm match={match} path={path} onSaved={reload} onClose={() => setMode(null)} />
      </Page>
    );
  }

  const banner = (
    <>
      <MatchBanner
        match={match}
        slim={hasScorecard}
        userId={user.id}
        headline={headline(match)}
        subline={subline(match)}
        aside={
          match.isOrganizer && (
            <div className="flex gap-2">
              <IconButton icon={Pencil} label="Change day, time or scorer" disabled={openEdit.busy} onClick={() => openEdit.run()} />
              {match.status === SCHEDULED && !match.stage && (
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
              {match.result?.type === 'TIE' && !match.result.givenUp && (
                <Link to={`${path}/score`} className={`${buttonClass('accent')} max-sm:px-3.5`}>
                  Super over
                </Link>
              )}
              {match.result && <IconButton icon={SquarePen} label="Correct the score" onClick={() => navigate(`${path}/score`)} />}
            </>
          )
        }
      />
      <FormError>{(openEdit.error ?? remove.error ?? error)?.message}</FormError>
    </>
  );

  return (
    <Page title={match.stage ? stageLabel(match.stage) : `Match ${match.number}`} hasHero back={back}>
      {hasScorecard ? (
        <Scorecard match={match} path={path} banner={banner} />
      ) : (
        <>
          {banner}
          <Sides match={match} />
        </>
      )}
      {mode === 'edit' && (
        <EditMatchDialog match={match} path={path} scorers={scorers} onSaved={reload} onClose={() => setMode(null)} />
      )}
    </Page>
  );
}
