import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { PlayerMarks } from '../../components/PlayerRole.jsx';

function PlayerRow({ player, position }) {
  return (
    <li className="flex items-center gap-2.5 border-b border-zinc-100">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-extrabold text-primary-700 tabular-nums">{position}</span>
      <span className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
        <span className="truncate">{player.name}</span>
        <PlayerMarks player={player} className="text-primary-600" />
      </span>
    </li>
  );
}

// One team's players, before play starts: the side picked for the match, or the whole squad.
export function SideCard({ match, side, className = '' }) {
  const picked = match.sides[side].length > 0;
  const players = picked ? match.sides[side] : match.squads[side];

  return (
    <Card aria-label={match[side].name} className={`min-h-0 min-w-0 flex-1 flex-col max-sm:short:px-2.5 max-sm:short:py-1.5 ${className}`}>
      <div className="flex items-center gap-2.5 border-b-2 border-primary-100 pb-2 max-lg:short:pb-1">
        <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-8 max-lg:hidden" />
        <h2 className="min-w-0 flex-1 truncate font-extrabold text-ink-950 max-lg:hidden lg:text-lg">{match[side].name}</h2>
        <p className="text-sm font-semibold text-zinc-600 max-lg:flex-1">
          {picked ? 'Playing' : 'Squad'} ({players.length})
        </p>
      </div>
      {players.length === 0 && <p className="py-3 text-zinc-600">No players yet</p>}
      <PagedList
        label={`${match[side].name} players`}
        items={players}
        row={2.75}
        maxRow={3.5}
        column={13}
        renderItem={(player, index) => <PlayerRow key={player.id} player={player} position={index + 1} />}
      />
    </Card>
  );
}
