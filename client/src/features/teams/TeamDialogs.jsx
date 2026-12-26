import { addPlayersSchema, newTeamSchema, parseSquad, teamDetailsSchema } from '@cricket/shared';
import { DialogForm } from '../../components/DialogForm.jsx';
import { request } from '../../lib/api.js';
import { useForm } from '../../lib/useForm.js';
import { SquadField } from './SquadField.jsx';
import { TeamFields } from './TeamFields.jsx';

// onSaved runs after each save, and should load the new data.
export function AddTeamDialog({ tournamentId, onSaved, onClose }) {
  const form = useForm({
    schema: newTeamSchema,
    initial: { name: '', shortName: '', players: '' },
    toPayload: (values) => ({ ...values, players: parseSquad(values.players) }),
    save: async (team) => {
      await request('POST', `/tournaments/${tournamentId}/teams`, team);
      await onSaved();
      onClose();
    },
  });

  return (
    <DialogForm title="Add a team" form={form} submitLabel="Add team" onClose={onClose}>
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <SquadField value={form.values.players} error={form.errors.players} onChange={(players) => form.change({ players })} />
    </DialogForm>
  );
}

export function RenameTeamDialog({ team, path, onSaved, onClose }) {
  const form = useForm({
    schema: teamDetailsSchema,
    initial: { name: team.name, shortName: team.shortName },
    toPayload: (values) => values,
    save: async (details) => {
      await request('PUT', path, details);
      await onSaved();
      onClose();
    },
  });

  return (
    <DialogForm title="Rename team" form={form} submitLabel="Save name" onClose={onClose}>
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
    </DialogForm>
  );
}

export function AddPlayersDialog({ team, path, onSaved, onClose }) {
  const form = useForm({
    schema: addPlayersSchema,
    initial: { players: '' },
    toPayload: (values) => ({ players: parseSquad(values.players) }),
    save: async (body) => {
      await request('POST', `${path}/players`, body);
      await onSaved();
      onClose();
    },
  });

  return (
    <DialogForm title={`Add players to ${team.name}`} form={form} submitLabel="Add to squad" onClose={onClose}>
      <SquadField value={form.values.players} error={form.errors.players} onChange={(players) => form.change({ players })} />
    </DialogForm>
  );
}
