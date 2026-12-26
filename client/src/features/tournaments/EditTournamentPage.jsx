import { Link, Navigate, useNavigate, useParams } from 'react-router';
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

  if (error && !data) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.isOrganizer) return <Navigate to={page} replace />;

  const { id, ...details } = data.tournament;

  return (
    <main className="pt-10">
      <Link to={page} className="font-semibold text-paint underline underline-offset-4">
        Back to {details.name}
      </Link>
      <h1 className="mt-4 font-display text-4xl font-black tracking-tight sm:text-5xl">Edit tournament</h1>
      <TournamentForm
        initial={details}
        submitLabel="Save changes"
        onSubmit={async (changes) => {
          await request('PUT', `/tournaments/${id}`, changes);
          navigate(page);
        }}
      />
    </main>
  );
}
