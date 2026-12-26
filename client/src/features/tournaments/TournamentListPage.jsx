import { Card } from '../../components/Card.jsx';
import { Page } from '../../components/Page.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { TournamentList } from './TournamentList.jsx';

export function TournamentListPage() {
  usePageTitle('Tournaments');
  const { data, error, reload } = useResource('/tournaments/mine');

  return (
    <Page title="Tournaments">
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!error && !data && <Loading />}
      {data && (
        <Card aria-label="Your tournaments" className="flex min-h-0 flex-1 flex-col">
          <TournamentList tournaments={data.tournaments} />
        </Card>
      )}
    </Page>
  );
}
