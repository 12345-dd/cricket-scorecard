import { useState } from 'react';
import { addPlayersSchema, parseSquad, TEAM_STATUS, teamDetailsSchema } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { SquadField } from './SquadField.jsx';
import { TeamFields } from './TeamFields.jsx';
import { useTeamForm } from './useTeamForm.js';

const STATUS_LABEL = {
  [TEAM_STATUS.PENDING]: 'Waiting for approval',
  [TEAM_STATUS.REJECTED]: 'Not approved',
};

function RenameForm({ team, path, onChanged }) {
  const form = useTeamForm({
    schema: teamDetailsSchema,
    initial: { name: team.name, shortName: team.shortName },
    toPayload: (values) => values,
    save: async (details) => {
      await request('PUT', path, details);
      await onChanged();
    },
  });
  const changed = form.values.name !== team.name || form.values.shortName !== team.shortName;

  return (
    <form noValidate onSubmit={form.submit} className="space-y-3">
      <TeamFields values={form.values} errors={form.errors} onChange={form.change} />
      <p role="alert" className="font-semibold text-leather empty:hidden">
        {form.formError}
      </p>
      {changed && (
        <Button type="submit" disabled={form.busy}>
          Save name
        </Button>
      )}
    </form>
  );
}

function AddPlayersForm({ path, onChanged }) {
  const form = useTeamForm({
    schema: addPlayersSchema,
    initial: { players: '' },
    toPayload: (values) => ({ players: parseSquad(values.players) }),
    save: async (body) => {
      await request('POST', `${path}/players`, body);
      await onChanged();
    },
  });

  return (
    <form noValidate onSubmit={form.submit} className="space-y-3">
      <SquadField label="Add players" rows={2} value={form.values.players} error={form.errors.players} onChange={(players) => form.change({ players })} />
      <p role="alert" className="font-semibold text-leather empty:hidden">
        {form.formError}
      </p>
      <Button type="submit" disabled={form.busy}>
        {form.busy ? 'Adding…' : 'Add to squad'}
      </Button>
    </form>
  );
}

export function TeamCard({ team, tournamentId, playersPerSide, isOrganizer, onChanged }) {
  const [open, setOpen] = useState(false);
  const path = `/tournaments/${tournamentId}/teams/${team.id}`;
  const action = useAction(async (method, suffix = '', body = undefined) => {
    await request(method, `${path}${suffix}`, body);
    await onChanged();
  });
  const setStatus = (status) => action.run('PUT', '/status', { status });
  const missing = playersPerSide - team.players.length;
  const details = [
    STATUS_LABEL[team.status],
    `${team.players.length} ${team.players.length === 1 ? 'player' : 'players'}`,
    missing > 0 && `needs ${missing} more`,
    team.captainName && `Captain ${team.captainName}`,
  ].filter(Boolean);

  return (
    <li className="border-t-2 border-rail py-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <PlateText value={team.shortName} size="md" tone={team.status === TEAM_STATUS.APPROVED ? 'paint' : 'plate'} />
        <div className="min-w-48 flex-1">
          <h3 className="text-xl font-bold break-words">{team.name}</h3>
          <p className="text-chalk">{details.join(', ')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOrganizer && team.status !== TEAM_STATUS.APPROVED && (
            <Button variant="paint" disabled={action.busy} onClick={() => setStatus(TEAM_STATUS.APPROVED)}>
              Approve
            </Button>
          )}
          {isOrganizer && team.status === TEAM_STATUS.PENDING && (
            <Button variant="outline" disabled={action.busy} onClick={() => setStatus(TEAM_STATUS.REJECTED)}>
              Reject
            </Button>
          )}
          <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Close squad' : 'Squad'}
          </Button>
        </div>
      </div>
      <p role="alert" className="mt-3 font-semibold text-paint empty:hidden">
        {action.error?.message}
      </p>

      {open && (
        <div className="on-plate mt-4 space-y-8 rounded-md bg-plate p-5 text-ink">
          <ol className="grid gap-x-8 sm:grid-cols-2">
            {team.players.map((player, index) => (
              <li key={player.id} className="flex min-h-12 items-center gap-3 border-b border-ink/15">
                <span className="w-6 text-right font-bold text-ink/60 tabular-nums">{index + 1}</span>
                <span className="min-w-0 flex-1 font-semibold break-words">{player.name}</span>
                {team.canEdit && (
                  <button
                    type="button"
                    disabled={action.busy}
                    aria-label={`Remove ${player.name}`}
                    onClick={() =>
                      window.confirm(`Remove ${player.name} from ${team.name}?`) &&
                      action.run('DELETE', `/players/${player.id}`)
                    }
                    className="min-h-11 px-2 text-sm font-semibold text-leather underline underline-offset-4"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
            {team.players.length === 0 && <li>No players yet</li>}
          </ol>
          {team.canEdit && (
            <>
              <AddPlayersForm path={path} onChanged={onChanged} />
              <RenameForm key={`${team.name}|${team.shortName}`} team={team} path={path} onChanged={onChanged} />
            </>
          )}
          {isOrganizer && (
            <Button
              variant="danger"
              disabled={action.busy}
              onClick={() =>
                window.confirm(`Delete ${team.name} and its squad? This can’t be undone.`) &&
                action.run('DELETE')
              }
            >
              Delete team
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
