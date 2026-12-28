import { BOARDS } from '@cricket/shared';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { Stage } from '../../components/Stage.jsx';
import { useResource } from '../../lib/useResource.js';
import { HonoursBoard } from './HonoursBoard.jsx';
import { PlayerPanel } from './PlayerPanel.jsx';
import { RankingCard } from './RankingCard.jsx';

// The records of a tournament. Large screens show the board beside a ranking or a player. Small ones show one at a time.
// params: board and player say what is open. onOpen({ board, player }) changes it.
export function StatsTab({ tournament, params, onOpen }) {
  const { data, error, reload } = useResource(`/tournaments/${tournament.id}/stats`);
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;

  const { players } = data;
  if (players.length === 0) {
    return (
      <Stage as="section" aria-label="Stats" className="flex-1 gap-2 px-5">
        <h2 className="font-display text-3xl leading-tight font-black">The honours board is empty</h2>
        <p className="max-w-sm text-zinc-200">Names go up as soon as the first match is finished.</p>
      </Stage>
    );
  }

  const picked = BOARDS.find(({ key }) => key === params.get('board'))?.key;
  const board = picked ?? BOARDS[0].key;
  const player = players.find(({ id }) => id === params.get('player'));
  const isOpen = Boolean(picked || player);
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <HonoursBoard players={players} openKey={board} onOpen={(key) => onOpen({ board: key })} className={`flex-1 xl:flex xl:max-w-88 2xl:max-w-100 ${isOpen ? 'hidden' : 'flex'}`} />
      {player ? (
        <PlayerPanel key={player.id} player={player} tournamentId={tournament.id} onBack={() => onOpen({ board })} />
      ) : (
        <RankingCard players={players} boardKey={board} onBack={() => onOpen({})} onOpenPlayer={(id) => onOpen({ board, player: id })} className={`xl:flex ${isOpen ? 'flex' : 'hidden'}`} />
      )}
    </div>
  );
}
