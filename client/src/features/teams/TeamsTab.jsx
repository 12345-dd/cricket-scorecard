import { Plus } from 'lucide-react';
import { useState } from 'react';
import { TEAM_STATUS } from '@cricket/shared';
import { Button } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { NoTeams } from './NoTeams.jsx';
import { TeamCard } from './TeamCard.jsx';
import { AddTeamDialog } from './TeamDialogs.jsx';
import { TeamPanel } from './TeamPanel.jsx';

// Teams that need a decision come first.
const ORDER = [TEAM_STATUS.PENDING, TEAM_STATUS.APPROVED, TEAM_STATUS.REJECTED];

// Large screens show the list and one team side by side. Small screens show one or the other.
export function TeamsTab({ tournament, teams, isOrganizer, openId, onOpen, onInvite, onChanged }) {
  const [adding, setAdding] = useState(false);
  const sorted = teams.toSorted((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const opened = sorted.find((team) => team.id === openId);
  const shown = opened ?? sorted[0];
  const isPlaying = teams.some(({ players }) => players.some(({ isMe }) => isMe));

  return (
    <div className="flex min-h-0 flex-1 gap-5">
      {!shown && <NoTeams onAdd={isOrganizer ? () => setAdding(true) : undefined} onInvite={onInvite} />}
      {shown && (
        <section aria-label="Teams" className={`min-w-0 flex-1 flex-col xl:flex xl:max-w-sm ${opened ? 'hidden' : 'flex'}`}>
          <PagedList
            label="Teams"
            items={sorted}
            row={4.5}
            maxRow={6}
            cards
            action={
              isOrganizer && (
                <Button onClick={() => setAdding(true)} className="ml-auto shrink-0 px-3.5 max-sm:flex-1">
                  <Plus size={18} aria-hidden="true" />
                  Add a team
                </Button>
              )
            }
            renderItem={(team) => (
              <TeamCard key={team.id} team={team} playersPerSide={tournament.rules.playersPerSide} selected={team === shown} onOpen={() => onOpen(team.id)} />
            )}
          />
        </section>
      )}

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
