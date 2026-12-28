import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { MATCH_STATUS } from '@cricket/shared';
import { Crest } from '../../components/Crest.jsx';
import { Stadium } from '../../components/Stadium.jsx';
import { matchTime } from '../../lib/format.js';
import { inningsOf, resultText, scoreText, superOverOf } from './score.js';
import { StageTag } from './StageTag.jsx';
import { StatusPill } from './StatusPill.jsx';

const { SCHEDULED, LIVE, COMPLETED } = MATCH_STATUS;
const TITLES = { [LIVE]: 'On now', [COMPLETED]: 'Latest result' };

function callToAction({ status, canScore }) {
  if (status === LIVE) return canScore ? 'Keep scoring' : 'See the score';
  if (status === COMPLETED) return 'See the match';
  return canScore ? (status === SCHEDULED ? 'Go to the toss' : 'Start scoring') : 'See the match';
}

function Side({ match, side }) {
  const innings = inningsOf(match, side);
  const superOver = superOverOf(match, side);
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-20 short:h-14 2xl:h-28" />
      <p className="line-clamp-2 leading-tight font-bold break-words 2xl:text-lg">{match[side].name}</p>
      {innings && (
        <p className="leading-none tabular-nums">
          <span className="block text-3xl font-extrabold short:text-2xl">{scoreText(innings)}</span>
          <span className="mt-1 block text-sm text-zinc-200">{innings.oversText} overs</span>
          {superOver && <span className="mt-1.5 block text-sm font-bold text-highlight-400">Super over {scoreText(superOver)}</span>}
        </p>
      )}
    </div>
  );
}

// The match that matters most now, as a tall panel beside a list. Large screens only.
export function FeaturedMatch({ match, tournamentId, userId, className = '' }) {
  const scoringNow = match.canScore && match.toss && !match.result;
  const page = `/tournaments/${tournamentId}/matches/${match.id}`;
  return (
    <section aria-label="Featured match" className={`on-primary relative isolate min-h-0 flex-col justify-between gap-3 overflow-hidden rounded-2xl bg-panel p-5 text-white shadow-lg shadow-ink-950/20 short:p-4 ${className}`}>
      <Stadium className="h-3/5 w-full bg-[position:42%_0%] opacity-60 [mask-image:linear-gradient(to_bottom,black_30%,transparent)]" />
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate font-display text-xl font-black">{TITLES[match.status] ?? 'Next match'}</h2>
        <StatusPill match={match} userId={userId} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
        <Side match={match} side="home" />
        <span aria-hidden="true" className="mt-6 font-display text-2xl text-highlight-400 italic short:mt-3 2xl:mt-10">
          v
        </span>
        <Side match={match} side="away" />
      </div>
      <div className="space-y-3 text-center">
        <div className="leading-snug">
          <StageTag stage={match.stage} className="mb-1.5 inline-block text-sm" />
          <p className="font-bold text-highlight-400">{match.result ? resultText(match.result, match) : matchTime(match)}</p>
          {match.tournament && <p className="truncate text-sm text-zinc-200">{match.tournament.name}</p>}
        </div>
        <Link
          to={scoringNow ? `${page}/score` : page}
          className="flex min-h-11 items-center justify-center gap-2 rounded-control bg-highlight-400 px-4 font-extrabold text-ink-950 transition-colors hover:bg-highlight-300"
        >
          {callToAction(match)}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
