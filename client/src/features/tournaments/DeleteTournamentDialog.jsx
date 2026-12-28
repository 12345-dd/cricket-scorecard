import { useNavigate } from 'react-router';
import { Button } from '../../components/Button.jsx';
import { Modal } from '../../components/Modal.jsx';
import { FormError } from '../../components/PageState.jsx';
import { request } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { useAction } from '../../lib/useAction.js';

export function DeleteTournamentDialog({ tournament, teamCount, matchCount, onClose }) {
  const navigate = useNavigate();
  const { run, busy, error } = useAction(async () => {
    await request('DELETE', `/tournaments/${tournament.id}`);
    navigate('/tournaments', { replace: true });
  });
  const inside = [teamCount > 0 && `${plural(teamCount, 'team')} with their players`, matchCount > 0 && plural(matchCount, 'fixture')].filter(Boolean).join(' and ');
  return (
    <Modal title="Delete this tournament?" onClose={onClose}>
      <p className="mb-5 break-words text-zinc-600">
        <b className="text-ink-950">{tournament.name}</b>
        {inside && `, ${inside},`} will be gone for everyone, and its links will stop working. This can’t be undone.
      </p>
      <FormError>{error?.message}</FormError>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onClose}>
          Keep it
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => run()}>
          {busy ? 'Deleting…' : 'Delete'}
        </Button>
      </div>
    </Modal>
  );
}
