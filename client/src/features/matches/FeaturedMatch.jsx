import { ArrowRight, Award } from 'lucide-react';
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

// The match that matters most now: compact banner on small/medium screens, tall panel on xl+.
export function FeaturedMatch({ match, tournamentId, userId, className = '' }) {
  const scoringNow = match.canScore && match.toss && !match.result;
  const page = `/tournaments/${tournamentId}/matches/${match.id}`;
  const target = scoringNow ? `${page}/score` : page;
  const title = TITLES[match.status] ?? 'Next match';
  const subtitle = match.result ? resultText(match.result, match) : matchTime(match);

  return (
    <section
      aria-label="Featured match"
      className={`on-primary relative isolate flex min-h-0 flex-col justify-between gap-3 overflow-hidden rounded-2xl bg-panel p-4 text-white shadow-lg shadow-ink-950/20 xl:p-5 short:p-3.5 ${className}`}
    >
      <Stadium className="h-full w-full bg-[position:42%_0%] opacity-50 [mask-image:linear-gradient(to_bottom,black_30%,transparent)] xl:h-3/5 xl:opacity-60" />

      {/* Compact horizontal layout for < xl screens */}
      <div className="flex flex-col gap-3 xl:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate font-display text-base font-black sm:text-lg">{title}</h2>
            <StageTag stage={match.stage} className="shrink-0 text-xs" />
          </div>
          <StatusPill match={match} userId={userId} />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <Crest team={match.home} className="h-9 shrink-0 sm:h-11" />
              <span className="truncate text-sm font-bold sm:text-base">{match.home.name}</span>
            </div>
            <span aria-hidden="true" className="shrink-0 font-display text-base text-highlight-400 italic">
              v
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <Crest team={match.away} opponent={match.home} className="h-9 shrink-0 sm:h-11" />
              <span className="truncate text-sm font-bold sm:text-base">{match.away.name}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 sm:shrink-0 sm:justify-end">
            <p className="truncate text-xs font-semibold text-highlight-400 sm:text-sm">{subtitle}</p>
            <Link
              to={target}
              className="flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-control bg-highlight-400 px-3.5 text-sm font-extrabold text-ink-950 transition-colors hover:bg-highlight-300"
            >
              {callToAction(match)}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Tall hero card layout for xl+ screens */}
      <div className="hidden min-h-0 flex-1 flex-col justify-between gap-3 xl:flex">
        <div className="flex items-center justify-between gap-3">
          <h2 className="truncate font-display text-xl font-black">{title}</h2>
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
            <p className="font-bold text-highlight-400">{subtitle}</p>
            {match.manOfTheMatch && (
              <p className="mt-1 flex items-center justify-center gap-1 truncate text-xs font-semibold text-zinc-200">
                <Award size={14} aria-hidden="true" className="shrink-0 text-highlight-400" />
                <span className="truncate">MOTM: {match.manOfTheMatch.name}</span>
              </p>
            )}
            {match.tournament && <p className="truncate text-sm text-zinc-200">{match.tournament.name}</p>}
          </div>
          <Link
            to={target}
            className="flex min-h-11 items-center justify-center gap-2 rounded-control bg-highlight-400 px-4 font-extrabold text-ink-950 transition-colors hover:bg-highlight-300"
          >
            {callToAction(match)}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
