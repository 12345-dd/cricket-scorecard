import { Crest } from '../../components/Crest.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { matchTime } from '../../lib/format.js';
import { inningsOf, otherSide, scoreText } from './score.js';
import { StatusPill } from './StatusPill.jsx';

// Phones: one line for each team. Larger screens: the teams face each other.
function Side({ match, side }) {
  const innings = inningsOf(match, side);
  const lost = match.result?.winner === otherSide(side);
  const mirrored = side === 'away';
  return (
    <div className={`flex min-w-0 items-center gap-3 sm:flex-1 sm:gap-4 ${mirrored ? 'sm:flex-row-reverse sm:text-right' : ''}`}>
      <Crest team={match[side]} opponent={mirrored ? match.home : undefined} className="h-10 sm:h-16 xl:h-24 short:xl:h-18" />
      <div className={`flex min-w-0 flex-1 items-center justify-between gap-3 sm:flex-col sm:gap-1.5 ${mirrored ? 'sm:items-end' : 'sm:items-start'}`}>
        <p title={match[side].name} className="line-clamp-2 min-w-0 max-sm:short:line-clamp-1 leading-tight font-bold sm:font-display sm:text-xl sm:font-black xl:text-3xl short:xl:text-2xl">
          {match[side].name}
        </p>
        {innings && (
          <p className={`flex shrink-0 items-center gap-2.5 ${mirrored ? 'sm:flex-row-reverse' : ''} ${lost ? 'opacity-75' : ''}`}>
            <PlateText value={scoreText(innings)} size="score" />
            <span className="text-sm text-zinc-200 tabular-nums max-sm:hidden xl:text-base">{innings.oversText} overs</span>
          </p>
        )}
      </div>
    </div>
  );
}

// The top of a match's page. headline and subline say how it stands. aside: small buttons. action: what to do next.
export function MatchBanner({ match, userId, headline, subline, aside, action }) {
  return (
    <header className="on-primary relative isolate shrink-0 overflow-hidden rounded-2xl bg-panel text-white shadow-lg shadow-ink-950/20">
      <Stadium className="w-full opacity-60 [mask-image:linear-gradient(to_top,black_30%,transparent)]" />
      <h1 className="sr-only">{`${match.home.name} v ${match.away.name}`}</h1>
      <div className="flex items-center justify-between gap-3 px-3 pt-2.5 sm:px-6 sm:pt-4 short:pt-2">
        <div className="flex min-w-0 items-center gap-3">
          <StatusPill match={match} userId={userId} />
          <p className="truncate text-sm font-semibold text-zinc-200 sm:text-base">{matchTime(match)}</p>
        </div>
        {aside}
      </div>
      <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-4 xl:py-6 short:py-2 max-sm:short:gap-1 max-sm:short:py-1">
        <Side match={match} side="home" />
        <span aria-hidden="true" className="font-display text-3xl text-highlight-400 italic max-sm:hidden">
          v
        </span>
        <Side match={match} side="away" />
      </div>
      <div className="flex min-h-14 items-center justify-between gap-3 bg-ink-950/45 px-3 py-1.5 sm:px-6 max-sm:short:min-h-11 max-sm:short:py-0.5">
        <div className="min-w-0 leading-snug">
          <p className="font-extrabold text-highlight-400 tabular-nums sm:text-lg">{headline}</p>
          {subline && <p className="truncate text-sm text-zinc-200 tabular-nums max-sm:short:hidden">{subline}</p>}
        </div>
        {action && <div className="flex shrink-0 gap-2">{action}</div>}
      </div>
    </header>
  );
}
