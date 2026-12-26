import { useNavigate } from 'react-router';
import { Page } from '../../components/Page.jsx';
import { request } from '../../lib/api.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { TournamentForm } from './TournamentForm.jsx';

export function NewTournamentPage() {
  usePageTitle('New tournament');
  const navigate = useNavigate();

  async function create(details) {
    const { tournament } = await request('POST', '/tournaments', details);
    navigate(`/tournaments/${tournament.id}`, { replace: true });
  }

  return (
    <Page title="New tournament">
      <TournamentForm submitLabel="Create" onSubmit={create} />
    </Page>
  );
}
