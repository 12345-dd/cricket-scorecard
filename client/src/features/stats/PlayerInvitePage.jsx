import { Link, useNavigate, useParams } from 'react-router';
import { Button, buttonClass } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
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

// Where a player claims their name in a squad, from the private link their captain sent.
export function PlayerInvitePage() {
  const { token } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const path = `/player-invites/${encodeURIComponent(token)}`;
  const { data, error, reload } = useResource(path);
  const accept = useAction(async () => {
    await request('POST', path);
    navigate('/career', { replace: true });
  });
  usePageTitle('Claim your name');

  return (
    <PublicPage>
      {error && !data && <LoadError error={error} onRetry={error.status === 404 ? undefined : reload} />}
      {error?.status === 404 && user && (
        <Link to="/career" className={`self-start ${buttonClass('secondary')}`}>
          Go to My cricket
        </Link>
      )}
      {!error && !data && <Loading />}
      {data && (
        <>
          <Hero title={data.tournament.name} detail={placeAndDate(data.tournament)} />
          <Card>
            <div className="flex items-center gap-4">
              <Crest team={data.team} className="h-16" />
              <div className="min-w-0 leading-tight">
                <h2 className="font-display text-2xl font-black text-ink-950">Are you {data.player.name}?</h2>
                <p className="mt-1 text-zinc-600">Playing for {data.team.name}</p>
              </div>
            </div>
            <p className="mt-4 text-zinc-600">
              {user ? 'Claim your name, and your runs, wickets and catches here count in your own career.' : 'Log in or create an account to keep your runs, wickets and catches in your own career.'}
            </p>
            {!user && <SignInLinks />}
            {user && (
              <div className="mt-5 space-y-3">
                <Button disabled={accept.busy} onClick={() => accept.run()}>
                  Yes, this is me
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
