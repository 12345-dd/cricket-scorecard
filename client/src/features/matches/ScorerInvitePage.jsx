import { useNavigate, useParams } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Hero } from '../../components/Hero.jsx';
import { FormError, LoadError, Loading } from '../../components/PageState.jsx';
import { PublicPage } from '../../components/PublicPage.jsx';
import { request } from '../../lib/api.js';
import { placeAndDate } from '../../lib/format.js';
import { useAction } from '../../lib/useAction.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { SignInLinks } from '../auth/SignInLinks.jsx';

export function ScorerInvitePage() {
  const { token } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const path = `/scorer-invites/${encodeURIComponent(token)}`;
  const { data, error, reload } = useResource(path);
  const accept = useAction(async () => {
    const { tournamentId } = await request('POST', path);
    navigate(`/tournaments/${tournamentId}?tab=fixtures`, { replace: true });
  });
  usePageTitle('Score matches');

  return (
    <PublicPage>
      {error && !data && <LoadError error={error} onRetry={error.status === 404 ? undefined : reload} />}
      {!error && !data && <Loading />}
      {data && (
        <>
          <Hero title={data.tournament.name} detail={placeAndDate(data.tournament)} />
          <Card>
            <h2 className="text-lg font-extrabold text-ink-950">You’re invited to score</h2>
            <p className="mt-1 text-slate-600">
              {user ? 'Join as a scorer, and the organizer can give you matches.' : 'You need an account, so the organizer can give you matches.'}
            </p>
            {!user && <SignInLinks />}
            {user && (
              <div className="mt-5 space-y-3">
                <Button disabled={accept.busy} onClick={() => accept.run()}>
                  Join as a scorer
                </Button>
                <FormError>{accept.error?.message}</FormError>
              </div>
            )}
          </Card>
        </>
      )}
    </PublicPage>
  );
}
