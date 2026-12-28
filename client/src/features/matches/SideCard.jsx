import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';

const CELL = 'w-19 shrink-0 text-right tabular-nums sm:w-22';

function PlayerRow({ name, position, bat, bowl, hasFigures }) {
  return (
    <li className="flex items-center gap-2.5 border-b border-zinc-100">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-extrabold text-primary-700 tabular-nums">{position}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
      {hasFigures && (
        <>
          <span className={CELL}>
            {bat ? (
              <>
                <b className="text-ink-950">
                  {bat.runs}
                  {bat.notOut && '*'}
                </b>{' '}
                <span className="text-sm text-zinc-600">({bat.balls})</span>
              </>
            ) : (
              <span className="text-zinc-500">–</span>
            )}
          </span>
          <span className={CELL}>
            {bowl ? (
              <>
                <b className="text-ink-950">
                  {bowl.wickets}-{bowl.runs}
                </b>{' '}
                <span className="text-sm text-zinc-600">({bowl.oversText})</span>
              </>
            ) : (
              <span className="text-zinc-500">–</span>
            )}
          </span>
        </>
      )}
    </li>
  );
}

// One team's players. Once play starts, each shows what they did with bat and ball, in batting order.
// figures: { batting, bowling } from the innings the team batted and bowled in, or null.
export function SideCard({ match, side, figures, className = '' }) {
  const picked = match.sides[side].length > 0;
  const players = picked ? match.sides[side] : match.squads[side];
  const batted = figures?.batting ?? [];
  const order = new Map(batted.map(({ playerId }, index) => [playerId, index]));
  const rows = players.toSorted((a, b) => (order.get(a.id) ?? batted.length) - (order.get(b.id) ?? batted.length));

  return (
    <Card aria-label={match[side].name} className={`min-h-0 min-w-0 flex-1 flex-col max-sm:short:px-2.5 max-sm:short:py-1.5 ${className}`}>
      <div className="flex items-center gap-2.5 border-b-2 border-primary-100 pb-2 max-lg:short:pb-1">
        <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-8 max-lg:hidden" />
        <h2 className="min-w-0 flex-1 truncate font-extrabold text-ink-950 max-lg:hidden lg:text-lg">{match[side].name}</h2>
        <p className={`text-sm font-semibold text-zinc-600 max-lg:flex-1 ${figures ? 'lg:hidden' : ''}`}>
          {picked ? 'Playing' : 'Squad'} ({players.length})
        </p>
        {figures && (
          <>
            <span className={`${CELL} text-sm font-bold text-primary-700`}>Batting</span>
            <span className={`${CELL} text-sm font-bold text-primary-700`}>Bowling</span>
          </>
        )}
      </div>
      {players.length === 0 && <p className="py-3 text-zinc-600">No players yet</p>}
      <PagedList
        label={`${match[side].name} players`}
        items={rows}
        row={2.75}
        maxRow={3.5}
        column={figures ? undefined : 13}
        renderItem={({ id, name }, index) => (
          <PlayerRow
            key={id}
            name={name}
            position={index + 1}
            hasFigures={Boolean(figures)}
            bat={batted.find(({ playerId }) => playerId === id)}
            bowl={figures?.bowling.find(({ playerId }) => playerId === id)}
          />
        )}
      />
    </Card>
  );
}
