import { ArrowLeft, Pencil, Trash2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { TEAM_STATUS } from '@cricket/shared';
import { Button, IconButton } from '../../components/Button.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { request } from '../../lib/api.js';
import { useAction } from '../../lib/useAction.js';
import { StatusBadge } from './StatusBadge.jsx';
import { AddPlayersDialog, RenameTeamDialog } from './TeamDialogs.jsx';

function PlayerRow({ number, player, busy, onRemove }) {
  return (
    <li className="flex items-center gap-3 border-b border-slate-200">
      <span className="w-6 text-right font-bold text-primary-700 tabular-nums">{number}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
      {onRemove && (
        <button
          type="button"
          disabled={busy}
          aria-label={`Remove ${player.name}`}
          title={`Remove ${player.name}`}
          onClick={onRemove}
          className="grid size-11 place-items-center rounded-control text-slate-500 hover:bg-red-50 hover:text-red-700"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

// One team and its squad. onBack returns to the list on small screens.
export function TeamPanel({ team, tournamentId, playersPerSide, isOrganizer, onChanged, onBack }) {
  const [dialog, setDialog] = useState(null);
  const path = `/tournaments/${tournamentId}/teams/${team.id}`;
  const action = useAction(async (method, suffix = '', body = undefined) => {
    await request(method, `${path}${suffix}`, body);
    await onChanged();
  });
  const setStatus = (status) => action.run('PUT', '/status', { status });
  const missing = playersPerSide - team.players.length;
  const detail = [team.captainName && `Captain ${team.captainName}`, missing > 0 && `Needs ${missing} more`].filter(Boolean).join(', ');
  const dialogProps = { team, path, onSaved: onChanged, onClose: () => setDialog(null) };

  return (
    <section aria-label={team.name} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3">
        <span className="xl:hidden">
          <IconButton icon={ArrowLeft} label="All teams" onClick={onBack} />
        </span>
        <span className="max-sm:hidden">
          <PlateText value={team.shortName} size="sm" tone="ink" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 title={team.name} className="truncate text-lg leading-snug font-extrabold text-ink-950 sm:text-xl">
            {team.name}
          </h2>
          <p className="truncate text-sm text-slate-600">{detail}</p>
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
            onClick={() => window.confirm(`Delete ${team.name} and its squad? This can’t be undone.`) && action.run('DELETE')}
          />
        )}
      </div>
      {action.error && (
        <div className="mt-3">
          <FormError>{action.error.message}</FormError>
        </div>
      )}

      <div className="mt-2 flex min-h-0 flex-1 flex-col sm:mt-2">
        {team.players.length === 0 && <p className="py-3 text-slate-600">No players yet</p>}
        <PagedList
          label={`${team.name} squad`}
          items={team.players}
          row={3}
          column={15}
          renderItem={(player, index) => (
            <PlayerRow
              key={player.id}
              number={index + 1}
              player={player}
              busy={action.busy}
              onRemove={
                team.canEdit &&
                (() => window.confirm(`Remove ${player.name} from ${team.name}?`) && action.run('DELETE', `/players/${player.id}`))
              }
            />
          )}
        />
      </div>
      {dialog === 'players' && <AddPlayersDialog {...dialogProps} />}
      {dialog === 'rename' && <RenameTeamDialog {...dialogProps} />}
    </section>
  );
}
