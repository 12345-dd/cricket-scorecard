import { plural } from '../../lib/format.js';
import { scoreFigure } from './boards.js';

const SHOWN = 12;

function describe({ opponent, line: { batting, bowling } }) {
  const did = [batting && `${plural(batting.runs, 'run')} off ${plural(batting.balls, 'ball')}`, bowling && plural(bowling.wickets, 'wicket')].filter(Boolean);
  return `v ${opponent.name}: ${did.join(', ') || 'didn’t bat or bowl'}`;
}

// The latest matches, oldest first: a column for the runs, with a red ball above it for each wicket taken.
// The list of matches beside it has the same figures.
export function FormChart({ games }) {
  const shown = games.slice(0, SHOWN).toReversed();
  const most = Math.max(1, ...shown.map(({ line }) => line.batting?.runs ?? 0));
  return (
    <section aria-label="Form" className="on-primary flex min-h-0 min-w-0 flex-1 flex-col gap-3 rounded-2xl bg-primary-700 px-4 py-2.5 text-white shadow-lg shadow-ink-950/20">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="font-display text-xl font-black">Form</h3>
        <p aria-hidden="true" className="flex items-center gap-1.5 text-sm font-semibold text-zinc-200">
          <span className="h-3 w-2 rounded-t-sm" style={{ background: 'var(--chart-1)' }} /> Runs
          <span className="ml-2 size-2.5 rounded-full bg-red-500" /> Wicket
        </p>
      </div>
      <ol aria-label="Latest matches, oldest first" className="flex min-h-0 flex-1 items-stretch gap-2 border-b border-white/30">
        {shown.map((game) => {
          const { batting, bowling } = game.line;
          return (
            <li key={`${game.tournament.id}-${game.id}`} title={describe(game)} className="flex min-w-0 flex-1 flex-col rounded-t-lg hover:bg-white/10">
              <span className="sr-only">{describe(game)}</span>
              {/* The marks and the number sit in their own space above the tallest column. */}
              <span aria-hidden="true" className="flex min-h-0 flex-1 flex-col items-center justify-end pt-10">
                <span className="relative w-full" style={{ height: `${(100 * (batting?.runs ?? 0)) / most}%` }}>
                  <span className="absolute inset-x-0 bottom-full flex flex-col items-center gap-0.5 pb-1">
                    <span className="flex flex-wrap justify-center gap-0.5">
                      {Array.from({ length: Math.min(5, bowling?.wickets ?? 0) }, (_, index) => (
                        <span key={index} className="size-2 rounded-full bg-red-500" />
                      ))}
                    </span>
                    <b className="text-sm leading-none font-extrabold tabular-nums">{batting ? scoreFigure(batting) : '–'}</b>
                  </span>
                  <span className="mx-auto block h-full max-w-6 rounded-t" style={{ background: 'var(--chart-1)' }} />
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <ol aria-hidden="true" className="-mt-1.5 flex shrink-0 gap-2 text-center text-xs font-semibold text-zinc-200">
        {shown.map((game) => (
          <li key={`${game.tournament.id}-${game.id}`} className="min-w-0 flex-1 truncate">
            {game.opponent.shortName}
          </li>
        ))}
      </ol>
    </section>
  );
}
