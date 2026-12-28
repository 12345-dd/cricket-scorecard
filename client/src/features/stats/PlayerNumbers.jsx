import { FORM, stageLabel } from '@cricket/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { formatDate } from '../../lib/format.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { bowlingFigure, oversOf, rate, scoreFigure } from './boards.js';
import { FormChart } from './FormChart.jsx';

const GROUPS = [
  {
    key: 'batting',
    label: 'Batting',
    lead: ({ batting }) => ['Runs', batting.runs],
    numbers: ({ batting }) => [
      ['Innings', batting.innings], ['Highest', scoreFigure(batting.highest)], ['Average', rate(batting.average)], ['SR', rate(batting.strikeRate, 0), 'Strike rate: runs from 100 balls'],
      ['Fours', batting.fours], ['Sixes', batting.sixes], ['50s', batting.fifties], ['100s', batting.hundreds],
    ],
  },
  {
    key: 'bowling',
    label: 'Bowling',
    lead: ({ bowling }) => ['Wickets', bowling.wickets],
    numbers: ({ bowling }) => [
      ['Innings', bowling.innings], [bowling.oversText ? 'Overs' : 'Bowled', oversOf(bowling)], ['Best', bowlingFigure(bowling.best)], ['Average', rate(bowling.average)],
      ['Economy', rate(bowling.economy)], ['Balls/wkt', rate(bowling.strikeRate), 'Balls bowled for each wicket'], ['Maidens', bowling.maidens], ['Runs given', bowling.runs],
    ],
  },
  {
    key: 'fielding',
    label: 'Fielding',
    lead: ({ fielding }) => ['In the field', fielding.dismissals],
    numbers: ({ fielding, matches, impact }) => [
      ['Catches', fielding.catches], ['Stumpings', fielding.stumpings], ['Run outs', fielding.runOuts], ['Matches', matches],
      ['Impact', impact, 'A run 1, a wicket 20, a catch, stumping or run out 10'], ['Per match', rate(matches > 0 ? impact / matches : null, 0), 'Impact points in each match'],
    ],
  },
];

function NumbersCard({ group, stats, className = '' }) {
  const [label, value] = group.lead(stats);
  return (
    <Card aria-label={group.label} className={`flex min-h-0 min-w-0 flex-col gap-2 px-3! py-2.5! sm:px-4! ${className}`}>
      <div className="flex shrink-0 items-end justify-between border-b-2 border-primary-100 pb-1.5">
        <h3 className="font-display text-xl font-black text-ink-950">{group.label}</h3>
        <p className="flex items-baseline gap-1.5 leading-none">
          <span className="text-sm text-zinc-600">{label}</span>
          <b className="text-3xl font-extrabold text-primary-600 tabular-nums">{value}</b>
        </p>
      </div>
      <dl className="grid min-h-0 flex-1 grid-cols-2 content-evenly gap-x-5 gap-y-1">
        {group.numbers(stats).map(([name, number, title]) => (
          <div key={name} title={title} className="flex items-baseline justify-between gap-2 border-b border-zinc-100 leading-tight">
            <dt className="truncate text-sm text-zinc-600">{name}</dt>
            <dd className="shrink-0 font-extrabold text-ink-950 tabular-nums">{number}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const OUTCOMES = {
  [FORM.WON]: ['Won', 'bg-highlight-400 text-ink-950'],
  [FORM.LOST]: ['Lost', 'bg-zinc-200 text-zinc-700'],
  [FORM.TIED]: ['Tied', 'bg-primary-200 text-ink-950'],
  [FORM.NO_RESULT]: ['No result', 'bg-primary-100 text-ink-950'],
};

function GameRow({ game, showTournament }) {
  const { batting, bowling, catches, stumpings, runOuts } = game.line;
  const [outcome, tone] = OUTCOMES[game.outcome];
  const inField = catches + stumpings + runOuts;
  const nothing = !batting && !bowling && inField === 0;
  const place = [showTournament && game.tournament.name, game.stage ? stageLabel(game.stage) : game.playsOn ? formatDate(game.playsOn) : `Match ${game.number}`].filter(Boolean).join(', ');
  return (
    <li className="border-b border-zinc-100 py-0.5">
      <Link to={`/tournaments/${game.tournament.id}/matches/${game.id}`} className="flex h-full items-center gap-2.5 rounded-xl px-1.5 hover:bg-primary-50 sm:gap-3">
        <Crest team={game.opponent} className="h-9" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-center gap-2">
            <b title={game.opponent.name} className="truncate font-bold text-ink-950">v {game.opponent.name}</b>
            <span title={outcome} className={`grid size-5 shrink-0 place-items-center rounded text-xs font-extrabold ${tone}`}>
              <span aria-hidden="true">{game.outcome}</span>
              <span className="sr-only">{outcome}</span>
            </span>
          </span>
          <span className="block truncate text-sm text-zinc-600">{place}</span>
        </span>
        <span className="shrink-0 text-right leading-tight tabular-nums">
          {batting && (
            <span className="block">
              <b className="text-lg font-extrabold text-ink-950">{scoreFigure(batting)}</b> <span className="text-sm text-zinc-600">({batting.balls})</span>
            </span>
          )}
          {(bowling || inField > 0) && (
            <span className="block text-sm font-semibold text-primary-700">{[bowling && bowlingFigure(bowling), inField > 0 && `${inField} in field`].filter(Boolean).join(', ')}</span>
          )}
          {nothing && <span className="text-sm text-zinc-600">Didn’t bat or bowl</span>}
        </span>
      </Link>
    </li>
  );
}

function GamesCard({ games, showTournament, className = '' }) {
  return (
    <Card aria-label="Matches" className={`flex min-h-0 min-w-0 flex-1 flex-col px-2.5! py-2.5! sm:px-4! ${className}`}>
      <h3 className="shrink-0 border-b-2 border-primary-100 pb-1.5 font-display text-xl font-black text-ink-950 max-sm:short:sr-only">Match by match</h3>
      {games.length === 0 && <p className="py-3 text-zinc-600">No finished matches yet</p>}
      <PagedList label="Matches, newest first" items={games} row={3.5} maxRow={4.25} column={19} renderItem={(game) => <GameRow key={`${game.tournament.id}-${game.id}`} game={game} showTournament={showTournament} />} />
    </Card>
  );
}

const VIEWS = [...GROUPS.map(({ key, label }) => ({ key, label })), { key: 'games', label: 'Matches' }];

// A player's totals and matches. Large screens show everything, and small ones a part at a time.
export function PlayerNumbers({ stats, games, showTournament = false }) {
  const [view, setView] = useState('batting');
  const isLarge = useMediaQuery('(min-width: 80rem) and (min-height: 45rem), (min-width: 48rem) and (min-height: 60rem)');
  if (isLarge) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="grid shrink-0 grid-cols-3 gap-4">
          {GROUPS.map((group) => (
            <NumbersCard key={group.key} group={group} stats={stats} className="min-h-56" />
          ))}
        </div>
        <div className="flex min-h-0 flex-1 gap-4">
          {games.length > 1 && <FormChart games={games} />}
          <GamesCard games={games} showTournament={showTournament} />
        </div>
      </div>
    );
  }
  const group = GROUPS.find(({ key }) => key === view);
  return (
    <>
      <Tabs label="Part of the game" tone="surface" items={VIEWS} value={view} onChange={setView} />
      {group ? <NumbersCard group={group} stats={stats} className="max-h-80 flex-1" /> : <GamesCard games={games} showTournament={showTournament} />}
    </>
  );
}
