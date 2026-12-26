import { addPlayersSchema, newTeamSchema, parseSquad, teamDetailsSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { Modal } from '../../components/Modal.jsx';
import { FormError } from '../../components/PageState.jsx';
import { request } from '../../lib/api.js';
import { SquadField } from './SquadField.jsx';
import { TeamFields } from './TeamFields.jsx';
import { useTeamForm } from './useTeamForm.js';

function DialogForm({ title, form, submitLabel, onClose, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <form noValidate onSubmit={form.submit} className="flex flex-col gap-4">
        {children}
        <FormError>{form.formError}</FormError>
        <Button type="submit" disabled={form.busy}>
          {form.busy ? 'Saving…' : submitLabel}
        </Button>
      </form>
    </Modal>
  );
}

// onSaved runs after each save, and should load the new data.
export function AddTeamDialog({ tournamentId, onSaved, onClose }) {
  const form = useTeamForm({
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
  const form = useTeamForm({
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
  const form = useTeamForm({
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
