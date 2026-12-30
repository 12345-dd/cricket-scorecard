import { ArrowLeft, Pencil, Trash2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { TEAM_STATUS } from '@cricket/shared';
import { Button, IconButton } from '../../components/Button.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError } from '../../components/PageState.jsx';
import { PlayerMarks } from '../../components/PlayerRole.jsx';
import { request } from '../../lib/api.js';
import { teamLook } from '../../lib/teamLook.js';
import { useAction } from '../../lib/useAction.js';
import { confirmToast, toast } from '../../lib/toast.jsx';
import { PlayerDialog } from './PlayerDialog.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { AddPlayersDialog, RenameTeamDialog } from './TeamDialogs.jsx';

function PlayerRow({ number, player, busy, onEdit, onRemove }) {
  return (
    <li className="flex items-center gap-3 border-b border-zinc-100">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-extrabold text-primary-700 tabular-nums">{number}</span>
      {onEdit ? (
        <button
          type="button"
          aria-label={`Role of ${player.name}`}
          title="Set role or captain"
          onClick={onEdit}
          className="group flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-control text-left font-semibold"
        >
          <span className="truncate group-hover:underline">{player.name}</span>
          {player.isMe && <You />}
          <PlayerMarks player={player} className="text-primary-600" />
          {!player.role && !player.isCaptain && <span className="shrink-0 text-sm font-semibold text-primary-600">Set role</span>}
        </button>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
          <span className="truncate">{player.name}</span>
          {player.isMe && <You />}
          <PlayerMarks player={player} className="text-primary-600" />
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          disabled={busy}
          aria-label={`Remove ${player.name}`}
          title={`Remove ${player.name}`}
          onClick={onRemove}
          className="grid size-11 place-items-center rounded-control text-zinc-500 hover:bg-red-50 hover:text-red-700"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

const You = () => <span className="shrink-0 rounded-full bg-highlight-400 px-2 text-xs leading-5 font-extrabold text-ink-950">You</span>;

// One team and its squad. isPlaying: the person looking is a player in this tournament. onBack returns to the list on small screens.
export function TeamPanel({ team, tournamentId, playersPerSide, isOrganizer, isPlaying, onChanged, onBack }) {
  const [dialog, setDialog] = useState(null);
  // The id of the player whose role is being set.
  const [editing, setEditing] = useState(null);
  const path = `/tournaments/${tournamentId}/teams/${team.id}`;
  const action = useAction(async (method, suffix = '', body = undefined) => {
    await request(method, `${path}${suffix}`, body);
    await onChanged();
  });
  const setStatus = (status) => action.run('PUT', '/status', { status });
  const look = teamLook(team);
  const edited = team.players.find(({ id }) => id === editing);
  const afterEdited = edited && team.players[team.players.indexOf(edited) + 1];
  const leader = team.players.find(({ isCaptain }) => isCaptain)?.name ?? team.captainName;
  const missing = playersPerSide - team.players.length;
  const detail = [leader && `Captain ${leader}`, missing > 0 && `Needs ${missing} more`].filter(Boolean).join(', ');
  const dialogProps = { team, path, onSaved: onChanged, onClose: () => setDialog(null) };

  return (
    <section aria-label={team.name} className="flex min-h-0 flex-1 flex-col">
      <div style={{ '--team': look.colour, '--team-deep': look.deep }} className="on-primary -mx-3 -mt-3 flex items-center gap-3 rounded-t-2xl bg-linear-to-r from-(--team) to-(--team-deep) px-3 py-2.5 text-white sm:-mx-5 sm:-mt-5 sm:px-5 sm:py-3.5">
        <span className="xl:hidden">
          <IconButton icon={ArrowLeft} label="All teams" onClick={onBack} />
        </span>
        <Crest team={team} className="h-14 max-sm:hidden short:h-11" />
        <div className="min-w-0 flex-1">
          <h2 title={team.name} className="truncate text-lg leading-snug font-extrabold sm:text-xl">
            {team.name}
          </h2>
          <p className="truncate text-sm">{detail}</p>
        </div>
        <StatusBadge status={team.status} />
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden sm:gap-2">
        {isOrganizer && team.status !== TEAM_STATUS.APPROVED && (
          <Button className="max-sm:px-3" disabled={action.busy} onClick={() => setStatus(TEAM_STATUS.APPROVED)}>
            Approve
          </Button>
        )}
        {isOrganizer && team.status === TEAM_STATUS.PENDING && (
          <Button variant="secondary" className="max-sm:px-3" disabled={action.busy} onClick={() => setStatus(TEAM_STATUS.REJECTED)}>
            Reject
          </Button>
        )}
        {team.canEdit && (
          <>
            <IconButton icon={UserPlus} label="Add players" onClick={() => setDialog('players')} />
            <IconButton icon={Pencil} label="Rename team" onClick={() => setDialog('rename')} />
          </>
        )}
        {isOrganizer && (
          <IconButton
            icon={Trash2}
            label="Delete team"
            variant="danger"
            disabled={action.busy}
            onClick={async () => {
              if (await confirmToast(`Delete ${team.name} and its squad? This can’t be undone.`, { confirmLabel: 'Delete' })) {
                await action.run('DELETE');
                toast.success('Team deleted');
              }
            }}
          />
        )}
      </div>
      {action.error && (
        <div className="mt-3">
          <FormError>{action.error.message}</FormError>
        </div>
      )}

      <div className="mt-2 flex min-h-0 flex-1 flex-col sm:mt-2">
        {team.players.length === 0 && <p className="py-3 text-zinc-600">No players yet</p>}
        <PagedList
          label={`${team.name} squad`}
          items={team.players}
          row={3}
          maxRow={3.75}
          column={15}
          renderItem={(player, index) => (
            <PlayerRow
              key={player.id}
              number={index + 1}
              player={player}
              busy={action.busy}
              onEdit={team.canEdit ? () => setEditing(player.id) : undefined}
              onRemove={
                team.canEdit &&
                (async () => {
                  if (await confirmToast(`Remove ${player.name} from ${team.name}?`, { confirmLabel: 'Remove' })) {
                    await action.run('DELETE', `/players/${player.id}`);
                    toast.success('Player removed');
                  }
                })
              }
            />
          )}
        />
      </div>
      {edited && (
        <PlayerDialog key={edited.id} player={edited} path={path} canLink={team.status === TEAM_STATUS.APPROVED} canBeMe={!isPlaying} onSaved={onChanged} onNext={afterEdited && (() => setEditing(afterEdited.id))} onClose={() => setEditing(null)} />
      )}
      {dialog === 'players' && <AddPlayersDialog {...dialogProps} missing={missing} />}
      {dialog === 'rename' && <RenameTeamDialog {...dialogProps} />}
    </section>
  );
}
