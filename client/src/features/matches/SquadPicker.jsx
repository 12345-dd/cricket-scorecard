import { Check, UserCog, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '../../components/Button.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError } from '../../components/PageState.jsx';
import { CaptainBadge, ROLE_LABELS, RoleIcon } from '../../components/PlayerRole.jsx';
import { teamLook } from '../../lib/teamLook.js';
import { PlayerDialog } from '../teams/PlayerDialog.jsx';
import { AddPlayersDialog } from '../teams/TeamDialogs.jsx';

function PlayerTile({ player, picked, disabled, onToggle, onEdit }) {
  const { name, role, isCaptain } = player;
  return (
    <li className="py-1">
      <div className={`flex h-full items-stretch rounded-xl transition-colors ${picked ? 'bg-primary-600 text-white' : 'bg-primary-50 text-ink-900'}`}>
        <button
          type="button"
          role="checkbox"
          aria-checked={picked}
          disabled={disabled}
          onClick={onToggle}
          className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 text-left disabled:opacity-45 ${picked ? 'on-primary' : 'enabled:hover:bg-primary-100'}`}
        >
          <span className={`grid size-6 shrink-0 place-items-center rounded-full ${picked ? 'bg-highlight-400 text-ink-950' : 'bg-white ring-1 ring-primary-200 ring-inset'}`}>
            {picked && <Check size={16} strokeWidth={3} aria-hidden="true" />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="flex items-center gap-2 font-bold">
              <span className="truncate">{name}</span>
              {isCaptain && <CaptainBadge />}
            </span>
            {role && <span className={`block truncate text-sm ${picked ? 'text-zinc-200' : 'text-zinc-600'}`}>{ROLE_LABELS[role]}</span>}
          </span>
          {!onEdit && role && <RoleIcon role={role} />}
        </button>
        {onEdit && (
          <button
            type="button"
            aria-label={`Role of ${name}`}
            title="Set role or captain"
            onClick={onEdit}
            className={`grid w-12 shrink-0 place-items-center rounded-xl ${picked ? 'text-highlight-400 hover:bg-white/12' : 'text-primary-600 hover:bg-primary-100'}`}
          >
            {role ? <RoleIcon role={role} className="size-6" /> : <UserCog size={20} aria-hidden="true" />}
          </button>
        )}
      </div>
    </li>
  );
}

// One team's side for the match. picks: player ids. onSaved loads the squad again after it is changed here.
export function SquadPicker({ match, side, picks, fewest, most, error, onChange, onSaved, className = '' }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const team = match[side];
  const squad = match.squads[side];
  const look = teamLook(team, side === 'away' ? match.home : undefined);
  const path = `/tournaments/${match.tournament.id}/teams/${team.id}`;
  const short = fewest - squad.length;
  const edited = squad.find(({ id }) => id === editing);
  const afterEdited = edited && squad[squad.indexOf(edited) + 1];
  const addButton = (
    <Button onClick={() => setAdding(true)} className="mt-4">
      <UserPlus size={18} aria-hidden="true" />
      Add players
    </Button>
  );

  return (
    <section aria-label={`${team.name} side`} className={`min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-950/5 ${className}`}>
      <div style={{ '--team': look.colour, '--team-deep': look.deep }} className="on-primary flex shrink-0 items-center gap-3 bg-linear-to-r from-(--team) to-(--team-deep) px-3 py-2.5 text-white sm:px-5 short:py-1.5">
        <Crest team={team} opponent={side === 'away' ? match.home : undefined} className="h-12 short:h-10" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-snug font-extrabold">{team.name}</h2>
          <div className="flex items-center gap-2.5">
            <p role="status" className="text-sm font-semibold whitespace-nowrap tabular-nums">
              {picks.length} of {most} picked
            </p>
            <span aria-hidden="true" className="flex gap-1 max-sm:hidden">
              {Array.from({ length: most }, (_, index) => (
                <span key={index} className={`size-2 rounded-full ${index < picks.length ? 'bg-highlight-400' : 'bg-white/30'}`} />
              ))}
            </span>
          </div>
        </div>
        {match.isOrganizer && squad.length > 0 && <IconButton icon={UserPlus} label={`Add players to ${team.name}`} onClick={() => setAdding(true)} />}
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-3 py-2 sm:px-5 sm:py-3">
        {squad.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <Crest team={team} opponent={side === 'away' ? match.home : undefined} className="h-20 opacity-25 grayscale short:hidden" />
            <h3 className="mt-3 text-lg font-extrabold text-ink-950">No players yet</h3>
            <p className="mt-1 max-w-xs text-zinc-600">
              {match.isOrganizer ? `Add at least ${fewest}. You can paste the whole list at once.` : `This team needs ${fewest} players. Ask the organizer to add them.`}
            </p>
            {match.isOrganizer && addButton}
          </div>
        ) : (
          <>
            {short > 0 && (
              <p className="mb-1 text-sm font-semibold text-zinc-600">
                This squad needs {short} more {short === 1 ? 'player' : 'players'}.
              </p>
            )}
            <PagedList
              label={`${team.name} squad`}
              items={squad}
              row={3.75}
              maxRow={4.5}
              column={13}
              cards
              renderItem={(player) => {
                const picked = picks.includes(player.id);
                return (
                  <PlayerTile
                    key={player.id}
                    player={player}
                    picked={picked}
                    disabled={!picked && picks.length >= most}
                    onToggle={() => onChange(picked ? picks.filter((id) => id !== player.id) : [...picks, player.id])}
                    onEdit={match.isOrganizer ? () => setEditing(player.id) : undefined}
                  />
                );
              }}
            />
          </>
        )}
        <FormError>{error}</FormError>
      </div>
      {adding && <AddPlayersDialog team={{ ...team, players: squad }} missing={most - squad.length} path={path} onSaved={onSaved} onClose={() => setAdding(false)} />}
      {edited && (
        <PlayerDialog key={edited.id} player={edited} path={path} onSaved={onSaved} onNext={afterEdited && (() => setEditing(afterEdited.id))} onClose={() => setEditing(null)} />
      )}
    </section>
  );
}
