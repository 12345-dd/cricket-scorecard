import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { FINAL_STAGE, FORMAT, MATCH_STATUS, placeText, stageLabel } from '@cricket/shared';
import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { matchTime } from '../../lib/format.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { inningsOf, scoreText, superOverOf } from '../matches/score.js';
import { fitsAsTree, placeBracket } from './bracket.js';

const { LIVE, COMPLETED } = MATCH_STATUS;
// Room between the rounds for the lines, as a share of the width.
const GAP = 5;

function Slot({ node, side, onDark }) {
  const { team, from } = node[side];
  const { match, winnerId } = node;
  const innings = match && team && inningsOf(match, side);
  const superOver = match && team && superOverOf(match, side);
  const won = team && winnerId === team.id;
  const lost = winnerId && !won;
  const quiet = onDark ? 'text-zinc-200' : 'text-zinc-600';
  return (
    <span className="flex min-h-0 flex-1 items-center gap-2 leading-tight">
      {team ? <Crest team={team} className="h-6 sm:h-7" /> : <span aria-hidden="true" className={`size-6 shrink-0 rounded-full border-2 border-dashed ${onDark ? 'border-white/40' : 'border-primary-200'}`} />}
      <span title={team?.name} className={`min-w-0 flex-1 truncate ${team ? (lost ? `font-semibold ${quiet}` : 'font-extrabold') : `text-sm ${quiet}`}`}>{team ? team.name : placeText(from)}</span>
      {superOver && <span className="shrink-0 text-xs font-bold tabular-nums">SO {scoreText(superOver)}</span>}
      {innings && <span className={`shrink-0 font-extrabold tabular-nums ${lost ? quiet : ''}`}>{scoreText(innings)}</span>}
      {won && (
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-highlight-400 text-ink-950">
          <Check size={13} strokeWidth={4} aria-hidden="true" />
          <span className="sr-only">Winner</span>
        </span>
      )}
    </span>
  );
}

function whenText({ match, playsOn, startsAt }) {
  if (match?.status === LIVE) return 'Live';
  if (match?.status === COMPLETED) return 'Played';
  return playsOn ? matchTime({ playsOn, startsAt }).replace(/,? \d{4}/, '') : '';
}

function BracketCard({ node, path }) {
  const isFinal = node.key === FINAL_STAGE;
  const isLive = node.match?.status === LIVE;
  const look = `flex h-full min-w-0 flex-col rounded-xl px-3 pt-1.5 pb-1 shadow-card ${isFinal ? 'on-primary bg-panel text-white ring-2 ring-highlight-400' : `bg-white text-ink-950 ring-1 ${isLive ? 'ring-red-600/50' : 'ring-ink-950/10'}`}`;
  const content = (
    <>
      <span className={`flex items-baseline justify-between gap-2 border-b pb-1 text-sm leading-tight ${isFinal ? 'border-white/20' : 'border-zinc-100'}`}>
        <b className={`shrink-0 ${isFinal ? 'text-highlight-400' : 'text-primary-700'}`}>{stageLabel(node.key)}</b>
        <span className={`min-w-0 truncate text-xs ${isLive ? 'font-bold' : ''} ${isLive && !isFinal ? 'text-red-700' : isFinal ? 'text-zinc-200' : 'text-zinc-600'}`}>{whenText(node)}</span>
      </span>
      <Slot node={node} side="home" onDark={isFinal} />
      <Slot node={node} side="away" onDark={isFinal} />
    </>
  );
  return node.match ? (
    <Link to={`${path}/matches/${node.match.id}`} className={`${look} transition-shadow hover:ring-2 hover:ring-primary-500`}>
      {content}
    </Link>
  ) : (
    <div className={look}>{content}</div>
  );
}

function Tree({ nodes, path }) {
  const places = useMemo(() => placeBracket(nodes), [nodes]);
  const rounds = Math.max(...nodes.map(({ round }) => round));
  // One or two rounds do not need the whole width.
  const width = (100 - GAP * (rounds - 1)) / rounds;
  const left = ({ x }) => x * (width + GAP);
  const lines = nodes.flatMap(({ key }) => {
    const to = places.get(key);
    return to.from.map((source) => {
      const from = places.get(source);
      const decided = Boolean(nodes.find((node) => node.key === source).winnerId);
      return { key: `${source}-${key}`, decided, path: `M${left(from) + width} ${from.y * 100}H${left(to) - GAP / 2}V${to.y * 100}H${left(to)}` };
    });
  });
  return (
    <div className={`relative mx-auto min-h-0 w-full flex-1 ${rounds === 1 ? 'max-w-md' : rounds === 2 ? 'max-w-4xl' : ''}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full" fill="none">
        {lines.map((line) => (
          <path key={line.key} d={line.path} vectorEffect="non-scaling-stroke" strokeWidth="3" className={line.decided ? 'stroke-highlight-400' : 'stroke-primary-200'} />
        ))}
      </svg>
      <ol aria-label="Bracket">
        {nodes.map((node) => {
          const place = places.get(node.key);
          return (
            <li key={node.key} className="absolute h-[min(8rem,23%)] min-h-23 -translate-y-1/2" style={{ left: `${left(place)}%`, width: `${width}%`, top: `${place.y * 100}%` }}>
              <BracketCard node={node} path={path} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// The matches that decide the title. A tree when it fits, or a list.
export function Bracket({ tournament, nodes, leagueDone }) {
  const isWide = useMediaQuery('(min-width: 48rem)');
  const path = `/tournaments/${tournament.id}`;
  const isKnockout = tournament.format.type === FORMAT.KNOCKOUT;
  const next = nodes.findIndex(({ winnerId }) => !winnerId);
  const reveal = useMemo(() => ({ index: Math.max(0, next) }), [next]);

  if (nodes.length === 0) {
    return (
      <Card aria-label="Bracket" className="flex flex-1 flex-col items-center justify-center text-center">
        <h2 className="text-lg font-extrabold text-ink-950">{isKnockout ? 'No draw yet' : 'No playoffs yet'}</h2>
        <p className="mt-1 max-w-sm text-zinc-600">{isKnockout ? 'The bracket appears here once the knockout is drawn, from the Fixtures tab.' : 'Approve at least 2 teams to see the way to the final.'}</p>
      </Card>
    );
  }
  return (
    <section aria-label={isKnockout ? 'Knockout' : 'Playoffs'} className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      {!isKnockout && !leagueDone && !nodes.some(({ match }) => match) && (
        <p className="shrink-0 rounded-lg bg-highlight-400/20 px-3 py-1.5 text-center text-sm font-semibold text-ink-950 max-sm:short:hidden">The teams are filled in when the league matches are done</p>
      )}
      {isWide && fitsAsTree(nodes) ? (
        <Tree nodes={nodes} path={path} />
      ) : (
        <PagedList label="Bracket" items={nodes} row={7} maxRow={9} column={19} cards reveal={reveal} renderItem={(node) => <li key={node.key} className="py-1.5"><BracketCard node={node} path={path} /></li>} />
      )}
    </section>
  );
}
