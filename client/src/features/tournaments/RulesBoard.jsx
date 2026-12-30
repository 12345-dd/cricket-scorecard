import { Trophy } from 'lucide-react';
import { useState } from 'react';
import { formatLines, ruleBoard } from '@cricket/shared';
import { PagedList } from '../../components/PagedList.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stage } from '../../components/Stage.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { useMediaQuery } from '../../lib/useMediaQuery.js';

// The way to the title, as numbered stops. The last one is the trophy.
function TitlePanel({ lines, className = '' }) {
  return (
    <Stage as="section" aria-labelledby="rules-title" className={`items-stretch! justify-start! gap-2 p-4 text-left! shadow-lg shadow-ink-950/20 max-sm:short:p-3 sm:p-5 ${className}`}>
      <h2 id="rules-title" className="flex shrink-0 items-center gap-2.5 font-display text-xl font-black max-sm:short:sr-only">
        <Trophy size={22} aria-hidden="true" className="text-highlight-400" />
        How the title is won
      </h2>
      <div className="flex min-h-0 flex-1 flex-col">
        <PagedList
          label="How the title is won"
          items={lines}
          row={4.5}
          maxRow={7}
          renderItem={({ key, title, text }, index) => (
            <li key={key} className="relative flex items-center gap-3.5">
              {index > 0 && <span aria-hidden="true" className="absolute top-0 left-4.5 h-1/2 w-0.5 -translate-x-1/2 bg-highlight-400/60" />}
              {index < lines.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-4.5 h-1/2 w-0.5 -translate-x-1/2 bg-highlight-400/60" />}
              <span aria-hidden="true" className={`relative grid size-9 shrink-0 place-items-center rounded-full font-extrabold tabular-nums ${key === 'final' ? 'bg-highlight-400 text-ink-950' : 'bg-ink-950 text-highlight-400 ring-2 ring-highlight-400'}`}>
                {key === 'final' ? <Trophy size={18} /> : key === 'tie' ? '=' : index + 1}
              </span>
              <span className="min-w-0 leading-tight">
                <b className="block font-extrabold">{title}</b>
                <span className="mt-0.5 line-clamp-3 text-sm text-zinc-200">{text}</span>
              </span>
            </li>
          )}
        />
      </div>
    </Stage>
  );
}

function RuleSection({ title, items }) {
  return (
    <section aria-label={title} className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-950/5">
      <h2 className="shrink-0 bg-ink-950 px-4 py-2.5 font-extrabold text-highlight-400 max-sm:short:sr-only">{title}</h2>
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-1 pb-3">
        <PagedList
          label={title}
          items={items}
          row={4.25}
          maxRow={6}
          column={18}
          renderItem={({ key, value, title: name, text }) => (
            <li key={key} className="flex items-center gap-3 border-b border-zinc-100">
              <span className="flex w-15 shrink-0 justify-center">
                {/* Two plates fill the column, so longer values such as DLS use smaller ones. */}
                <PlateText value={value} size={value.length > 2 ? 'xs' : 'sm'} tone="ink" />
              </span>
              <span className="min-w-0 leading-tight">
                <b title={name} className="line-clamp-1 font-extrabold break-all text-ink-950">{name}</b>
                <span className="mt-0.5 line-clamp-2 text-sm text-zinc-600">{text}</span>
              </span>
            </li>
          )}
        />
      </div>
    </section>
  );
}

// All the rules, each with its number. Large screens show every part at once. Smaller ones have a tab for each.
export function RulesBoard({ tournament, teamCount }) {
  const isWide = useMediaQuery('(min-width: 80rem)');
  const [picked, setPicked] = useState('title');
  const lines = formatLines(tournament.format, teamCount >= 2 ? teamCount : tournament.format.teams);
  const sections = ruleBoard(tournament);

  if (isWide) {
    return (
      <div className="flex min-h-0 flex-1 gap-4">
        <TitlePanel lines={lines} className="w-80 shrink-0 2xl:w-100" />
        {sections.map((section) => <RuleSection {...section} key={section.key} />)}
      </div>
    );
  }
  const shown = sections.find(({ key }) => key === picked);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Tabs
        label="Kinds of rules"
        tone="surface"
        items={[{ key: 'title', label: 'Title' }, ...sections.map(({ key }) => ({ key, label: { match: 'Match', extras: 'Extras', points: 'Points' }[key] }))]}
        value={shown ? picked : 'title'}
        onChange={setPicked}
      />
      {shown ? <RuleSection {...shown} key={shown.key} /> : <TitlePanel lines={lines} className="flex-1" />}
    </div>
  );
}
