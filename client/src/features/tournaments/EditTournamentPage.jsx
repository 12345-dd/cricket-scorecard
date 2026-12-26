import { Navigate, useNavigate, useParams } from 'react-router';
import { Page } from '../../components/Page.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { request } from '../../lib/api.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { useResource } from '../../lib/useResource.js';
import { TournamentForm } from './TournamentForm.jsx';

export function EditTournamentPage() {
  usePageTitle('Edit tournament');
  const { tournamentId } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useResource(`/tournaments/${tournamentId}`);
  const page = `/tournaments/${tournamentId}`;

  if (data && !data.isOrganizer) return <Navigate to={page} replace />;

  const { id, ...details } = data?.tournament ?? {};

  return (
    <Page title="Edit tournament" back={{ to: page, label: 'Back to the tournament' }}>
      {error && !data && <LoadError error={error} onRetry={reload} />}
      {!error && !data && <Loading />}
      {data && (
        <TournamentForm
          initial={details}
          submitLabel="Save"
          onSubmit={async (changes) => {
            await request('PUT', `/tournaments/${id}`, changes);
            navigate(page);
          }}
        />
      )}
    </Page>
  );
}
