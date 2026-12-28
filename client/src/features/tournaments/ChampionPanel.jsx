import { Trophy } from 'lucide-react';
import { Crest } from '../../components/Crest.jsx';
import { Stage } from '../../components/Stage.jsx';

// The winners, on a floodlit panel beside a list. Large screens only: small ones name them at the top of the page.
export function ChampionPanel({ champion, detail }) {
  return (
    <Stage as="section" aria-label="Champions" className="w-84 shrink-0 gap-4 p-5 shadow-lg shadow-ink-950/20 max-xl:hidden 2xl:w-100 short:gap-2 short:p-4">
      <span className="grid size-16 place-items-center rounded-full bg-highlight-400 text-ink-950 shadow-lg motion-safe:animate-pop short:size-12">
        <Trophy aria-hidden="true" className="size-1/2" />
      </span>
      <p className="font-display text-2xl font-black text-highlight-400">Champions</p>
      <Crest team={champion} className="h-40 motion-safe:animate-pop 2xl:h-48 short:h-28" />
      <h2 title={champion.name} className="line-clamp-2 font-display text-3xl leading-tight font-black short:text-2xl">{champion.name}</h2>
      {detail && <p className="text-zinc-200">{detail}</p>}
    </Stage>
  );
}
