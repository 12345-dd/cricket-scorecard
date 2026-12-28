import { rankPlayers } from '@cricket/shared';
import { ArrowLeft, Crown } from 'lucide-react';
import { IconButton } from '../../components/Button.jsx';
import { Card } from '../../components/Card.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { PlayerBadge } from '../../components/PlayerBadge.jsx';
import { PlayerMarks } from '../../components/PlayerRole.jsx';
import { teamLook } from '../../lib/teamLook.js';
import { BOARD_TEXT, noteFor } from './boards.js';

function RankRow({ row, rank, text, onOpen }) {
  const look = teamLook(row.team);
  const isFirst = rank === 1;
  return (
    <li className="border-b border-zinc-100 py-0.5">
      <button type="button" onClick={onOpen} className={`relative flex h-full w-full items-center gap-2.5 rounded-xl px-2 text-left hover:bg-primary-50 sm:gap-3.5 ${row.isMe ? 'bg-highlight-400/20' : ''}`}>
        <span className="w-6 shrink-0 text-center font-extrabold text-ink-950 tabular-nums">
          {isFirst ? <Crown size={22} aria-hidden="true" className="fill-highlight-400 text-ink-950" /> : rank}
          {isFirst && <span className="sr-only">1</span>}
        </span>
        <PlayerBadge name={row.name} look={look} className="size-9 text-sm" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex min-w-0 items-center gap-2">
            <b title={row.name} className="truncate font-bold text-ink-950">{row.name}</b>
            <PlayerMarks player={row} className="text-primary-600 max-sm:hidden" />
            {row.isMe && <span className="shrink-0 rounded-md bg-ink-950 px-1.5 text-xs leading-5 font-bold text-white">You</span>}
          </span>
          <span className="block truncate text-sm text-zinc-600 tabular-nums">
            {row.team.shortName}, {text.detail(row.stats)}
          </span>
          {/* How they compare with the best. */}
          <span aria-hidden="true" className="mt-1 block h-1 overflow-hidden rounded-full bg-primary-50">
            <span className="block h-full rounded-full" style={{ width: `${100 * row.share}%`, background: look.colour }} />
          </span>
        </span>
        <b className={`min-w-12 shrink-0 text-right font-extrabold text-ink-950 tabular-nums ${isFirst ? 'text-3xl' : 'text-2xl'}`}>{text.figure(row.stats)}</b>
      </button>
    </li>
  );
}

// One record in full, best first. onBack: small screens only.
export function RankingCard({ players, boardKey, onBack, onOpenPlayer, className = '' }) {
  const text = BOARD_TEXT[boardKey];
  const { rows, fewestBalls } = rankPlayers(players, boardKey);
  const note = noteFor(boardKey, fewestBalls);
  return (
    <Card aria-label={text.title} className={`min-h-0 min-w-0 flex-1 flex-col px-2.5! py-2.5! sm:px-4! ${className}`}>
      <div className="flex shrink-0 items-center gap-3 border-b-2 border-primary-100 pb-2">
        <span className="xl:hidden">
          <IconButton icon={ArrowLeft} label="All records" onClick={onBack} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="truncate font-display text-xl font-black text-ink-950">{text.title}</h2>
          {note && <p className="line-clamp-2 text-sm text-zinc-600">{note}</p>}
        </div>
      </div>
      <PagedList key={boardKey} label={text.title} items={rows} row={3.5} maxRow={4.25} renderItem={(row, index) => <RankRow key={row.id} row={row} rank={index + 1} text={text} onOpen={() => onOpenPlayer(row.id)} />} />
    </Card>
  );
}
