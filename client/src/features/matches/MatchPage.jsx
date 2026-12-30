import { CloudRain, Coins, Pencil, RotateCcw, Share2, SquarePen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { FINAL_STAGE, MATCH_STATUS, stageLabel } from '@cricket/shared';
import { Button, buttonClass, IconButton } from '../../components/Button.jsx';
import { Page } from '../../components/Page.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast, toast } from '../../lib/toast.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { MatchBanner } from './MatchBanner.jsx';
import { EditMatchDialog } from './MatchDialogs.jsx';
import { resultText, tossSummary } from './score.js';
import { Scorecard } from './Scorecard.jsx';
import { ShareDialog } from './ShareDialog.jsx';
import { Sides } from './Sides.jsx';
import { TossForm } from './TossForm.jsx';

const { SCHEDULED, TOSS, LIVE } = MATCH_STATUS;

function headline(match) {
  if (match.result) return resultText(match.result, match);
  const superOver = match.score.at(-1)?.superOver;
  return superOver ? 'Super over in progress' : tossSummary(match);
}

function subline(match) {
  if (match.stage === FINAL_STAGE && match.result?.winner) return `Champions of ${match.tournament.name}`;
  if (match.isAbandoned) return 'Called off before the start';
  if (match.result) return tossSummary(match);
  return match.scorer ? `Scorer: ${match.scorer.name}` : 'No scorer yet';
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

  const abandon = useAction(async (isOff) => {
    await request(isOff ? 'PUT' : 'DELETE', `${path}/abandoned`);
    await reload();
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
          <div className="flex gap-2">
            <IconButton icon={Share2} label="Share the live score" onClick={() => setMode('share')} />
            {match.isOrganizer && <IconButton icon={Pencil} label="Change day, time or scorer" disabled={openEdit.busy} onClick={() => openEdit.run()} />}
            {match.isOrganizer && match.status === SCHEDULED && !match.stage && (
              <IconButton
                icon={Trash2}
                label="Delete match"
                variant="danger"
                disabled={remove.busy}
                onClick={async () => {
                  if (await confirmToast('Delete this match from the fixtures?', { confirmLabel: 'Delete' })) {
                    await remove.run();
                    toast.success('Match deleted');
                  }
                }}
              />
            )}
          </div>
        }
        action={
          match.canScore && (
            <>
              {beforeFirstBall && !match.toss && (
                <Button variant="accent" onClick={() => setMode('toss')}>
                  Start toss
                </Button>
              )}
              {beforeFirstBall && (
                <IconButton
                  icon={CloudRain}
                  label="Abandon match"
                  disabled={abandon.busy}
                  onClick={async () => {
                    const msg = `Abandon this match without playing it? ${match.stage ? 'The team placed higher goes through.' : 'Both teams share the points.'} To play it on another day, change its day instead.`;
                    if (await confirmToast(msg, { confirmLabel: 'Abandon match' })) {
                      await abandon.run(true);
                      toast.info('Match abandoned');
                    }
                  }}
                />
              )}
              {match.isAbandoned && (
                <Button variant="accent" disabled={abandon.busy} onClick={() => abandon.run(false)} className="max-sm:px-3.5">
                  <RotateCcw size={18} aria-hidden="true" />
                  Play it after all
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
              {match.result && !match.isAbandoned && <IconButton icon={SquarePen} label="Correct the score" onClick={() => navigate(`${path}/score`)} />}
            </>
          )
        }
      />
      <FormError>{(openEdit.error ?? remove.error ?? abandon.error ?? error)?.message}</FormError>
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
      {mode === 'share' && <ShareDialog match={match} overlayPath={match.canScore ? path : undefined} onClose={() => setMode(null)} />}
      {mode === 'edit' && (
        <EditMatchDialog match={match} path={path} scorers={scorers} onSaved={reload} onClose={() => setMode(null)} />
      )}
    </Page>
  );
}
