import { ArrowLeft } from 'lucide-react';
import { IconButton } from '../../components/Button.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { PlayerBadge } from '../../components/PlayerBadge.jsx';
import { PlayerMarks } from '../../components/PlayerRole.jsx';
import { plural } from '../../lib/format.js';
import { teamLook } from '../../lib/teamLook.js';
import { useResource } from '../../lib/useResource.js';
import { PlayerNumbers } from './PlayerNumbers.jsx';

// One player's tournament. onBack returns to the ranking.
export function PlayerPanel({ player, tournamentId, onBack }) {
  const { data, error, reload } = useResource(`/tournaments/${tournamentId}/stats/${player.id}`);
  const look = teamLook(player.team);
  return (
    <section aria-label={player.name} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 short:gap-2">
      <div className="on-primary flex shrink-0 items-center gap-3 rounded-2xl px-3 py-2 text-white sm:px-4" style={{ background: `linear-gradient(to right, ${look.deep}, ${look.colour})` }}>
        <IconButton icon={ArrowLeft} label="Back to the ranking" onClick={onBack} />
        <PlayerBadge name={player.name} look={look} className="size-11 text-base ring-2 ring-white max-sm:hidden" />
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="flex min-w-0 items-center gap-2 text-lg font-extrabold sm:text-xl">
            <span title={player.name} className="truncate">{player.name}</span>
            <PlayerMarks player={player} />
          </h2>
          <p className="truncate text-sm">
            {player.team.name}, {plural(player.stats.matches, 'match', 'matches')}
          </p>
        </div>
      </div>
      {!data && (error ? <LoadError error={error} onRetry={reload} /> : <Loading />)}
      {data && <PlayerNumbers stats={player.stats} games={data.games} />}
    </section>
  );
}
