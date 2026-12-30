import { Plus } from 'lucide-react';
import { useState } from 'react';
import { TEAM_STATUS } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { plural } from '../../lib/format.js';
import { StatusBadge, statusLabel } from './StatusBadge.jsx';
import { AddTeamDialog } from './TeamDialogs.jsx';
import { TeamPanel } from './TeamPanel.jsx';

// Teams that need a decision come first.
const ORDER = [TEAM_STATUS.PENDING, TEAM_STATUS.APPROVED, TEAM_STATUS.REJECTED];

function TeamRow({ team, selected, onOpen }) {
  const approved = team.status === TEAM_STATUS.APPROVED;
  return (
    <li className="border-b border-zinc-100 py-1">
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={onOpen}
        className={`flex h-full w-full items-center gap-3 rounded-xl px-2 text-left ${selected ? 'xl:bg-primary-100' : 'hover:bg-primary-50'}`}
      >
        <Crest team={team} className="h-11" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-extrabold text-ink-950">{team.name}</span>
          <span className="block truncate text-sm text-zinc-600">
            {plural(team.players.length, 'player')}
            {!approved && <span className="sm:hidden xl:inline">, {statusLabel(team.status).toLowerCase()}</span>}
          </span>
        </span>
        {!approved && (
          <span className="max-sm:hidden xl:hidden">
            <StatusBadge status={team.status} />
          </span>
        )}
      </button>
    </li>
  );
}

// Large screens show the list and one team side by side. Small screens show one or the other.
export function TeamsTab({ tournament, teams, isOrganizer, openId, onOpen, onChanged }) {
  const [adding, setAdding] = useState(false);
  const sorted = teams.toSorted((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const opened = sorted.find((team) => team.id === openId);
  const shown = opened ?? sorted[0];
  const isPlaying = teams.some(({ players }) => players.some(({ isMe }) => isMe));

  return (
    <div className="flex min-h-0 flex-1 gap-5">
      <Card aria-label="Teams" className={`min-w-0 flex-1 flex-col xl:flex xl:max-w-sm ${opened ? 'hidden' : 'flex'}`}>
        {sorted.length === 0 && (
          <p className="py-3 text-zinc-600">
            {isOrganizer ? 'No teams yet. Share the invite link with captains, or add a team yourself.' : 'No teams yet.'}
          </p>
        )}
        <PagedList
          label="Teams"
          items={sorted}
          row={4}
          maxRow={4.5}
          action={
            isOrganizer && (
              <Button variant="secondary" onClick={() => setAdding(true)} className="ml-auto shrink-0 px-3.5">
                <Plus size={18} aria-hidden="true" />
                Add a team
              </Button>
            )
          }
          renderItem={(team) => (
            <TeamRow key={team.id} team={team} selected={team === shown} onOpen={() => onOpen(team.id)} />
          )}
        />
      </Card>

      {shown && (
        <Card as="div" className={`min-w-0 flex-1 flex-col xl:flex ${opened ? 'flex' : 'hidden'}`}>
          <TeamPanel
            key={shown.id}
            team={shown}
            tournamentId={tournament.id}
            playersPerSide={tournament.rules.playersPerSide}
            isOrganizer={isOrganizer}
            isPlaying={isPlaying}
            onBack={() => onOpen(null)}
            onChanged={async () => {
              // Approving moves a team down the list. Keep showing the same one.
              onOpen(shown.id, { replace: true });
              await onChanged();
            }}
          />
        </Card>
      )}
      {adding && <AddTeamDialog tournamentId={tournament.id} playersPerSide={tournament.rules.playersPerSide} isPlaying={isPlaying} onSaved={onChanged} onClose={() => setAdding(false)} />}
    </div>
  );
}
