import { useState } from 'react';
import { FORM, FORMAT } from '@cricket/shared';
import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { LoadError, Loading } from '../../components/PageState.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stage } from '../../components/Stage.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { plural } from '../../lib/format.js';
import { teamLook } from '../../lib/teamLook.js';
import { useResource } from '../../lib/useResource.js';
import { Bracket } from './Bracket.jsx';
import { ChampionPanel } from './ChampionPanel.jsx';

const CELL = 'w-5.5 shrink-0 text-right tabular-nums sm:w-8';
const WIDE_ONLY = 'max-sm:hidden';
const RATE = 'w-12 shrink-0 text-right tabular-nums sm:w-18';
const POINTS = 'w-9 shrink-0 text-center sm:ml-3 sm:w-13';
const SHOWN_FORM = 5;

const OUTCOMES = {
  [FORM.WON]: { label: 'Won', tone: 'bg-highlight-400 text-ink-950' },
  [FORM.LOST]: { label: 'Lost', tone: 'bg-zinc-200 text-zinc-700' },
  [FORM.TIED]: { label: 'Tied', tone: 'bg-primary-200 text-ink-950' },
  [FORM.NO_RESULT]: { label: 'No result', tone: 'bg-primary-100 text-ink-950' },
};

const rateText = (rate) => `${rate > 0.0005 ? '+' : rate < -0.0005 ? '−' : ''}${Math.abs(rate).toFixed(2)}`;

// The latest results, newest last.
function Form({ form, className = '' }) {
  return (
    <ol aria-label="Latest results" className={`flex shrink-0 gap-1 ${className}`}>
      {form.slice(-SHOWN_FORM).map((outcome, index) => (
        <li key={index} title={OUTCOMES[outcome].label} className={`grid size-5 place-items-center rounded text-xs leading-none font-extrabold sm:size-6 ${OUTCOMES[outcome].tone}`}>
          <span aria-hidden="true">{outcome}</span>
          <span className="sr-only">{OUTCOMES[outcome].label}</span>
        </li>
      ))}
    </ol>
  );
}

// goesThrough: the team is in a place that leads to the playoffs.
function TeamRow({ row, rank, isLeader, goesThrough }) {
  const { team, played, won, lost, tied, noResult, netRunRate, points, form } = row;
  return (
    <li className={`flex items-center gap-1 border-b border-zinc-100 pr-1.5 max-sm:text-sm sm:gap-2 sm:pr-3 ${isLeader ? 'bg-highlight-400/15' : ''}`}>
      <span aria-hidden="true" className="h-3/5 w-1 shrink-0 rounded-full" style={{ background: teamLook(team).colour }} />
      <span title={goesThrough ? 'A place in the playoffs' : undefined} className={`grid h-6 w-5 shrink-0 place-items-center rounded font-extrabold text-ink-950 tabular-nums sm:h-8 sm:w-8 sm:text-lg ${goesThrough ? 'bg-highlight-400' : ''}`}>{rank}</span>
      <Crest team={team} className="h-7 sm:h-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pl-1 sm:pl-1.5 2xl:flex-row 2xl:items-center 2xl:gap-4">
        <p title={team.name} className="line-clamp-2 min-w-0 leading-tight font-bold text-ink-950 sm:line-clamp-1 2xl:flex-1">{team.name}</p>
        <Form form={form} className="max-sm:hidden empty:max-2xl:hidden 2xl:w-34" />
      </div>
      <span className={CELL}>{played}</span>
      <span className={CELL}>{won}</span>
      <span className={CELL}>{lost}</span>
      <span className={`${CELL} ${WIDE_ONLY}`}>{tied}</span>
      <span className={`${CELL} ${WIDE_ONLY}`}>{noResult}</span>
      <span className={`${RATE} font-semibold ${netRunRate < -0.0005 ? 'text-red-700' : 'text-ink-950'}`}>{rateText(netRunRate)}</span>
      <span className={POINTS}>
        <b className={`inline-block min-w-8 rounded-md px-1.5 py-1 text-lg leading-none font-extrabold tabular-nums sm:min-w-10 sm:text-xl ${isLeader ? 'bg-ink-950 text-highlight-400' : 'bg-primary-100 text-ink-950'}`}>{points}</b>
      </span>
    </li>
  );
}

function Heading({ title, children, className }) {
  return (
    <abbr title={title} className={`no-underline ${className}`}>
      {children}
    </abbr>
  );
}

function Leader({ row, playedCount, matchCount }) {
  const { team, points, won, played, netRunRate } = row;
  const left = matchCount - playedCount;
  return (
    <Stage as="section" aria-label="Top of the table" className="w-84 shrink-0 justify-between gap-3 p-5 shadow-lg shadow-ink-950/20 max-xl:hidden 2xl:w-100 short:p-4">
      <p className="font-display text-xl font-black">Top of the table</p>
      <div className="flex min-h-0 flex-col items-center gap-3 short:gap-2">
        <Crest team={team} className="h-32 motion-safe:animate-pop 2xl:h-40 short:h-20" />
        <h2 title={team.name} className="line-clamp-2 font-display text-2xl leading-tight font-black short:text-xl">{team.name}</h2>
        <p className="flex items-center gap-3">
          <PlateText value={points} tone="highlight" size="md" />
          <span className="font-bold">points</span>
        </p>
        <p className="text-zinc-200 tabular-nums">
          Won {won} of {played}, run rate {rateText(netRunRate)}
        </p>
      </div>
      <div className="w-full">
        <div className="h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-highlight-400" style={{ width: `${(100 * playedCount) / matchCount}%` }} />
        </div>
        <p className="mt-2 text-sm text-zinc-200 tabular-nums">{left > 0 ? `${plural(left, 'league match', 'league matches')} left to play` : 'The league is finished'}</p>
      </div>
    </Stage>
  );
}

function PointsTable({ tournament, data: { rows, playedCount, bracket } }) {
  const { win, shared } = tournament.points;
  const hasLeader = playedCount > 0;
  // The teams above this line play for the title.
  const throughCount = Math.max(0, ...bracket.flatMap(({ home, away }) => [home.from.seed ?? 0, away.from.seed ?? 0]));
  return (
    <section aria-label="Points table" className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink-950/5">
      <div className="flex shrink-0 items-center gap-1 bg-ink-950 py-2.5 pr-2.5 pl-3 text-sm font-bold text-white sm:gap-2 sm:pr-3 sm:pl-4">
        <h2 className="min-w-0 flex-1 truncate text-highlight-400">Points table</h2>
        <span className="w-34 shrink-0 max-2xl:hidden">Latest</span>
        <Heading title="Played" className={CELL}>P</Heading>
        <Heading title="Won" className={CELL}>W</Heading>
        <Heading title="Lost" className={CELL}>L</Heading>
        <Heading title="Tied" className={`${CELL} ${WIDE_ONLY}`}>T</Heading>
        <Heading title="No result" className={`${CELL} ${WIDE_ONLY}`}>NR</Heading>
        <Heading title="Net run rate" className={RATE}>NRR</Heading>
        <Heading title="Points" className={POINTS}>Pts</Heading>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-1 pb-2 sm:px-2">
        <PagedList
          label="Teams, best first"
          items={rows}
          row={3.375}
          maxRow={4.5}
          renderItem={(row, index) => <TeamRow key={row.team.id} row={row} rank={index + 1} isLeader={hasLeader && index === 0} goesThrough={index < throughCount} />}
        />
      </div>
      <p className="shrink-0 bg-primary-50 px-3 py-2 text-sm leading-tight text-zinc-600 sm:px-4 max-sm:short:hidden">
        {hasLeader ? `Win ${win}, tie or no result ${shared}. Level on points: run rate decides.${throughCount > 0 ? ` The top ${throughCount} go through.` : ''}` : 'No results yet. The table fills in as matches finish.'}
      </p>
    </section>
  );
}

export function TableTab({ tournament }) {
  const [picked, setPicked] = useState(null);
  const { data, error, reload } = useResource(`/tournaments/${tournament.id}/standings`);
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;

  const { rows, playedCount, matchCount, leagueDone, bracket, champion } = data;
  const isKnockout = tournament.format.type === FORMAT.KNOCKOUT;
  if (rows.length === 0 && !isKnockout) {
    return (
      <Card aria-label="Points table" className="flex flex-1 flex-col items-center justify-center text-center">
        <h2 className="text-lg font-extrabold text-ink-950">No teams yet</h2>
        <p className="mt-1 max-w-sm text-zinc-600">Approved teams appear here, and move up as they win.</p>
      </Card>
    );
  }

  const hasPlayoffs = !isKnockout && bracket.length > 0;
  const showsBracket = isKnockout || (hasPlayoffs && (picked ?? (leagueDone ? 'playoffs' : 'points')) === 'playoffs');
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      {champion && <ChampionPanel champion={champion} detail={tournament.name} />}
      {!champion && !showsBracket && playedCount > 0 && <Leader row={rows[0]} playedCount={playedCount} matchCount={matchCount} />}
      <div className="flex min-w-0 flex-1 flex-col gap-3 short:gap-2">
        {hasPlayoffs && (
          <Tabs
            label="Table or playoffs"
            tone="surface"
            items={[{ key: 'points', label: 'Points' }, { key: 'playoffs', label: 'Playoffs' }]}
            value={showsBracket ? 'playoffs' : 'points'}
            onChange={setPicked}
          />
        )}
        {showsBracket ? <Bracket tournament={tournament} nodes={bracket} leagueDone={leagueDone} /> : <PointsTable tournament={tournament} data={data} />}
      </div>
    </div>
  );
}
