import { useNavigate } from 'react-router';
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
    <main className="pt-10">
      <h1 className="font-display text-4xl font-black tracking-tight sm:text-5xl">New tournament</h1>
      <TournamentForm submitLabel="Create tournament" onSubmit={create} />
    </main>
  );
}
