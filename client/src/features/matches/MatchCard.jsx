import { Award } from 'lucide-react';
import { Link } from 'react-router';
import { Crest } from '../../components/Crest.jsx';
import { matchTime } from '../../lib/format.js';
import { inningsOf, otherSide, resultText, scoreText, superOverOf } from './score.js';
import { StageTag } from './StageTag.jsx';
import { StatusPill } from './StatusPill.jsx';

// Heights for PagedList, in rem.
export const MATCH_CARD = { row: 7.75, maxRow: 11, column: 19, cards: true };

function TeamLine({ match, side }) {
  const innings = inningsOf(match, side);
  const superOver = superOverOf(match, side);
  const lost = match.result?.winner === otherSide(side);
  return (
    <span className="flex min-h-0 flex-1 items-center gap-2.5">
      <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-7 roomy:h-10" />
      <span className={`min-w-0 flex-1 truncate roomy:text-lg ${lost ? 'font-semibold text-zinc-600' : 'font-extrabold text-ink-950'}`}>{match[side].name}</span>
      {innings && (
        <span className={`shrink-0 tabular-nums ${lost ? 'text-zinc-600' : 'text-ink-950'}`}>
          {superOver && <span className="mr-2 rounded-sm bg-highlight-300 px-1.5 py-0.5 text-xs font-bold text-ink-950">SO {scoreText(superOver)}</span>}
          <span className="mr-1.5 text-xs text-zinc-600">({innings.oversText})</span>
          <span className="text-lg font-extrabold roomy:text-2xl">{scoreText(innings)}</span>
        </span>
      )}
    </span>
  );
}

// One match as a list item. detail: shown above the teams in place of the day and time.
export function MatchCard({ match, tournamentId, userId, detail }) {
  const live = match.status === 'LIVE';
  const completed = Boolean(match.result);
  return (
    <li className="[container-type:size] py-1.5">
      <Link
        to={`/tournaments/${tournamentId}/matches/${match.id}`}
        className={`group flex h-full flex-col rounded-2xl bg-white px-3.5 pt-2 pb-1.5 shadow-card ring-1 transition-all hover:-translate-y-0.5 hover:shadow-md hover:ring-2 hover:ring-primary-500 ${
          live ? 'ring-red-600/50' : completed ? 'ring-primary-200/80' : 'ring-ink-950/5'
        }`}
      >
        <span className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-1.5">
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <StageTag stage={match.stage} />
            {!match.stage && match.number && (
              <span className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-bold text-zinc-600 tabular-nums">
                #{match.number}
              </span>
            )}
            <span className={`min-w-0 flex-1 truncate text-xs sm:text-sm ${completed ? 'font-bold text-primary-700' : 'font-medium text-zinc-600'}`}>
              {completed ? resultText(match.result, match, { short: true }) : (detail ?? (match.playsOn ? matchTime(match) : `Match ${match.number}`))}
            </span>
          </span>
          <StatusPill match={match} userId={userId} />
        </span>
        <TeamLine match={match} side="home" />
        <TeamLine match={match} side="away" />
        {match.manOfTheMatch && (
          <span className="mt-0.5 flex items-center gap-1 truncate border-t border-zinc-100 pt-1 text-xs font-semibold text-zinc-600">
            <Award size={13} aria-hidden="true" className="shrink-0 text-amber-500" />
            <span className="truncate">MOTM: {match.manOfTheMatch.name}</span>
          </span>
        )}
      </Link>
    </li>
  );
}
