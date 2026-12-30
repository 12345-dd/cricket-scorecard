import { addPlayersSchema, newTeamSchema, teamDetailsSchema } from '@cricket/shared';
import { DialogForm } from '../../components/DialogForm.jsx';
import { request } from '../../lib/api.js';
import { useForm } from '../../lib/useForm.js';
import { PlayingSwitch } from './PlayingSwitch.jsx';
import { isLong, SquadRows } from './SquadRows.jsx';
import { emptyRows, findMe, toPlayers } from './squadRows.js';
import { TeamFields } from './TeamFields.jsx';

const sizeFor = (count) => (isLong(count) ? 'wide' : 'large');

// onSaved runs after each save, and should load the new data.
// isPlaying: the person adding the team is a player in this tournament already.
export function AddTeamDialog({ tournamentId, playersPerSide, isPlaying, onSaved, onClose }) {
  const form = useForm({
    schema: newTeamSchema,
    initial: () => ({ name: '', shortName: '', players: emptyRows(playersPerSide) }),
    toPayload: ({ players, ...details }) => {
      const me = findMe(players);
      return { ...details, players: toPlayers(players), me: me ? { role: me.role, isCaptain: me.isCaptain } : null };
    },
    save: async (team) => {
      await request('POST', `/tournaments/${tournamentId}/teams`, team);
      await onSaved();
      onClose();
    },
  });

  const { players } = form.values;
  const change = (changed) => form.change({ players: changed });

  return (
    <DialogForm title="Add a team" size={sizeFor(playersPerSide)} form={form} submitLabel="Add team" onClose={onClose}>
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <SquadRows
        rows={players}
        wanted={playersPerSide}
        extra={!isPlaying && <PlayingSwitch rows={players} onChange={change} />}
        error={form.errors.players}
        onChange={change}
      />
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

// missing: how many players the team still needs.
export function AddPlayersDialog({ team, path, missing, onSaved, onClose }) {
  const wanted = Math.max(1, missing);
  const form = useForm({
    schema: addPlayersSchema,
    initial: () => ({ players: emptyRows(wanted) }),
    toPayload: (values) => ({ players: toPlayers(values.players) }),
    save: async (body) => {
      await request('POST', `${path}/players`, body);
      await onSaved();
      onClose();
    },
  });

  return (
    <DialogForm title={`Add players to ${team.name}`} size={sizeFor(wanted)} form={form} submitLabel="Add to squad" onClose={onClose}>
      <SquadRows rows={form.values.players} wanted={wanted} after={team.players.length} error={form.errors.players} onChange={(players) => form.change({ players })} />
    </DialogForm>
  );
}
