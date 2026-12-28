import { rankPlayers, BOARDS } from '@cricket/shared';
import { ChevronRight } from 'lucide-react';
import { PagedList } from '../../components/PagedList.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { BOARD_TEXT } from './boards.js';

function RecordRow({ boardKey, leader, isOpen, onOpen }) {
  const { title, figure } = BOARD_TEXT[boardKey];
  return (
    <li className="border-b border-highlight-400/25 py-1 last:border-0">
      <button
        type="button"
        disabled={!leader}
        aria-current={isOpen ? 'true' : undefined}
        onClick={onOpen}
        className={`flex h-full w-full items-center gap-3 rounded-lg px-2.5 text-left ${isOpen ? 'xl:bg-white/15' : ''} enabled:hover:bg-white/10`}
      >
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-display font-bold text-highlight-400">{title}</span>
          <span className="block truncate text-zinc-200">
            {leader ? (
              <>
                <b className="font-bold text-white">{leader.name}</b> {leader.team.shortName}
              </>
            ) : (
              'Waiting for a name'
            )}
          </span>
        </span>
        {leader && <b className="shrink-0 text-2xl font-extrabold text-white tabular-nums">{figure(leader.stats)}</b>}
        {leader && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-highlight-400" />}
      </button>
    </li>
  );
}

// Like the board in a clubhouse: every record, with the name of who holds it in gold and white.
export function HonoursBoard({ players, openKey, onOpen, className = '' }) {
  return (
    <section aria-label="Honours board" className={`on-primary relative isolate min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl bg-panel px-2 py-2.5 text-white shadow-lg shadow-ink-950/20 sm:px-4 ${className}`}>
      <Stadium className="w-full opacity-30 [mask-image:linear-gradient(to_top,black_10%,transparent)]" />
      <h2 className="shrink-0 border-b-2 border-highlight-400 pb-2 text-center font-display text-xl font-black max-sm:short:sr-only">Honours board</h2>
      <PagedList
        label="Records"
        items={BOARDS}
        row={3.25}
        maxRow={4.75}
        renderItem={({ key }) => <RecordRow key={key} boardKey={key} leader={rankPlayers(players, key).rows[0]} isOpen={key === openKey} onOpen={() => onOpen(key)} />}
      />
    </section>
  );
}
