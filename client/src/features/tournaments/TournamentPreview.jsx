import { Crest } from '../../components/Crest.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stage } from '../../components/Stage.jsx';
import { formatDate } from '../../lib/format.js';
import { initials } from '../../lib/initials.js';
import { RulesList } from './RulesList.jsx';

function Count({ value, label }) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold">
      <PlateText value={value || '–'} tone="highlight" size="sm" />
      {label}
    </p>
  );
}

// How the tournament will look to captains, changing as the form is filled in.
export function TournamentPreview({ values: { name, venue, startsOn, rules } }) {
  const title = name.trim();
  return (
    <aside aria-label="Preview" className="hidden w-80 shrink-0 flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-950/5 xl:flex 2xl:w-100">
      <Stage className="shrink-0 gap-3 rounded-none! px-5 py-6 short:gap-2 short:py-3">
        <Crest team={{ id: 'preview', shortName: initials(title || 'Your Cup') }} className="h-20 short:hidden" />
        <div className="w-full">
          <p className="line-clamp-2 font-display text-2xl leading-tight font-black break-words">{title || 'Your tournament'}</p>
          <p className="mt-1 truncate text-sm text-zinc-200">{[venue.trim(), startsOn && `Starts ${formatDate(startsOn)}`].filter(Boolean).join(', ') || 'Ground and first day'}</p>
        </div>
        <div className="flex gap-5">
          <Count value={rules.playersPerSide} label="a side" />
          <Count value={rules.oversPerInnings} label={rules.oversPerInnings === 1 ? 'over' : 'overs'} />
        </div>
      </Stage>
      <div className="flex min-h-0 flex-1 flex-col px-5 py-3">
        <h2 className="font-extrabold text-ink-950">How you’ll play</h2>
        <RulesList rules={{ ...rules, wallZones: rules.wallZones.filter((wall) => wall.label.trim()) }} />
      </div>
    </aside>
  );
}
