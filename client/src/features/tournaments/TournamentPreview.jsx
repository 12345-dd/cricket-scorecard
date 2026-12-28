import { ChevronRight } from 'lucide-react';
import { formatLines, formatPlan } from '@cricket/shared';
import { Crest } from '../../components/Crest.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stage } from '../../components/Stage.jsx';
import { formatDate } from '../../lib/format.js';
import { initials } from '../../lib/initials.js';
import { titleRoute } from './MatchesStep.jsx';
import { RulesList } from './RulesList.jsx';

function Count({ value, label }) {
  return (
    <p className="flex flex-col items-center gap-1 text-sm font-semibold">
      <PlateText value={value || '–'} tone="highlight" size="sm" />
      {label}
    </p>
  );
}

// How the tournament will look to captains, changing as the form is filled in. step: the one on screen.
export function TournamentPreview({ values: { name, venue, startsOn, rules, format }, step }) {
  const title = name.trim();
  const teams = Number(format.teams) || 0;
  const onMatches = step === 'Matches';
  return (
    <aside aria-label="Preview" className="hidden w-80 shrink-0 flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-950/5 xl:flex 2xl:w-100">
      <Stage className="shrink-0 gap-3 rounded-none! px-5 py-5 short:gap-2 short:py-3">
        <Crest team={{ id: 'preview', shortName: initials(title || 'Your Cup') }} className="h-20 short:hidden" />
        <div className="w-full">
          <p className="line-clamp-2 font-display text-2xl leading-tight font-black break-words short:line-clamp-1">{title || 'Your tournament'}</p>
          <p className="mt-1 truncate text-sm text-zinc-200">{[venue.trim(), startsOn && `Starts ${formatDate(startsOn)}`].filter(Boolean).join(', ') || 'Ground and first day'}</p>
        </div>
        <div className="flex gap-6">
          <Count value={rules.playersPerSide} label="a side" />
          <Count value={rules.oversPerInnings} label={rules.oversPerInnings === 1 ? 'over' : 'overs'} />
          <Count value={formatPlan(format, teams).total} label="matches" />
        </div>
      </Stage>
      <ol aria-label="The way to the title" className="flex shrink-0 items-center justify-center gap-1 bg-highlight-400 px-2 py-2 text-sm font-extrabold text-ink-950">
        {titleRoute(format, teams).map((stop, index) => (
          <li key={stop} className="flex items-center gap-1">
            {index > 0 && <ChevronRight size={15} strokeWidth={3} aria-hidden="true" />}
            {stop}
          </li>
        ))}
      </ol>
      <div className="flex min-h-0 flex-1 flex-col px-5 py-3">
        <h2 className="font-extrabold text-ink-950">{onMatches ? 'How the title is won' : 'How you’ll play'}</h2>
        {onMatches ? (
          <RulesList key="title" row={4.25} lines={formatLines(format, Math.max(2, teams))} />
        ) : (
          <RulesList key="play" rules={{ ...rules, wallZones: rules.wallZones.filter((wall) => wall.label.trim()) }} />
        )}
      </div>
    </aside>
  );
}
