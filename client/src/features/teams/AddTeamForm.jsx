import { useState } from 'react';
import { newTeamSchema, parseSquad } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { request } from '../../lib/api.js';
import { SquadField } from './SquadField.jsx';
import { TeamFields } from './TeamFields.jsx';
import { useTeamForm } from './useTeamForm.js';

export function AddTeamForm({ tournamentId, onChanged }) {
  const [open, setOpen] = useState(false);
  const form = useTeamForm({
    schema: newTeamSchema,
    initial: { name: '', shortName: '', players: '' },
    toPayload: (values) => ({ ...values, players: parseSquad(values.players) }),
    save: async (team) => {
      await request('POST', `/tournaments/${tournamentId}/teams`, team);
      await onChanged();
      setOpen(false);
    },
  });

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Add a team yourself
      </Button>
    );
  }
  return (
    <form noValidate onSubmit={form.submit} className="on-plate space-y-5 rounded-md bg-plate p-5 text-ink">
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <SquadField value={form.values.players} error={form.errors.players} onChange={(players) => form.change({ players })} />
      <p role="alert" className="font-semibold text-leather empty:hidden">
        {form.formError}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={form.busy}>
          {form.busy ? 'Adding…' : 'Add team'}
        </Button>
        <Button variant="quiet" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
