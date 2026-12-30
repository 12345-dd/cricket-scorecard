import { Award } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card } from '../../components/Card.jsx';
import { Crest } from '../../components/Crest.jsx';
import { PagedList } from '../../components/PagedList.jsx';
import { FormError, Loading } from '../../components/PageState.jsx';
import { PlayerBadge } from '../../components/PlayerBadge.jsx';
import { PlayerMarks } from '../../components/PlayerRole.jsx';
import { Tabs } from '../../components/Tabs.jsx';
import { plural } from '../../lib/format.js';
import { teamLook } from '../../lib/teamLook.js';
import { useMediaQuery } from '../../lib/useMediaQuery.js';
import { useResource } from '../../lib/useResource.js';
import { BALL_TONES, ballLabel, describeBall } from '../scoring/ball.js';
import { otherSide, scoreText } from './score.js';
import { buildScorecard, extrasText, standouts } from './scorecard.js';

const CARD = 'flex min-h-0 min-w-0 flex-col overflow-hidden p-0!';
const BODY = 'flex min-h-0 flex-1 flex-col px-2.5 pb-2 sm:px-4 sm:pb-3 short:pb-2';
const BAND = 'on-primary flex shrink-0 items-center gap-1 px-4 py-1.5 text-sm font-bold text-white sm:px-5.5';
const CELL = 'w-7.5 shrink-0 text-right tabular-nums';
const WIDE_CELL = 'w-13 shrink-0 text-right tabular-nums';

// The heading of a card, in the colours of the team it is about.
function Band({ look, children }) {
  return (
    <div className={BAND} style={{ background: `linear-gradient(to right, ${look.deep}, ${look.colour})` }}>
      {children}
    </div>
  );
}

const rate = (value, digits) => (value === null ? '–' : value.toFixed(digits));

// The best figure hangs on a dark plate, like a number on the scoreboard.
function Figure({ value, isTop, topLabel }) {
  return (
    <span className="flex w-10 shrink-0 justify-end tabular-nums">
      <span className={`min-w-7 rounded-md text-center font-extrabold ${isTop ? 'bg-ink-950 px-1.5 py-0.5 text-highlight-400' : 'pr-1 text-right text-ink-950'}`}>
        {value}
        {isTop && <span className="sr-only">, {topLabel}</span>}
      </span>
    </span>
  );
}

// How a batter's runs compare with the top score. Gold: runs from fours and sixes.
function RunBar({ runs, boundaryRuns, most }) {
  if (!runs) return null;
  const width = (value) => ({ width: `${(100 * value) / most}%` });
  return (
    <span aria-hidden="true" className="absolute inset-x-0 -bottom-1 flex h-1 overflow-hidden rounded-full">
      <span className="bg-highlight-400" style={width(Math.min(boundaryRuns, runs))} />
      <span className="bg-primary-500" style={width(Math.max(0, runs - boundaryRuns))} />
    </span>
  );
}

function BatterRow({ row, most, look }) {
  const { player, runs, balls, fours, sixes, strikeRate, howOut, fall, atCrease, onStrike, waiting } = row;
  return (
    <li className={`relative flex items-center gap-1 border-b-4 border-zinc-100 px-1.5 ${atCrease ? 'bg-primary-50' : ''}`}>
      <PlayerBadge name={player.name} look={look} className={`mr-1.5 size-7 text-xs max-sm:hidden ${waiting ? 'opacity-45' : ''}`} />
      <div className="flex min-w-0 flex-1 flex-col xl:flex-row xl:items-center xl:gap-3">
        <span className={`flex min-w-0 items-center gap-2 leading-tight xl:flex-1 ${waiting ? 'font-medium text-zinc-600' : 'font-bold text-ink-950'}`}>
          {onStrike && <span title="On strike" className="size-2 shrink-0 rounded-full bg-highlight-400 ring-2 ring-ink-950" />}
          <span className="truncate" title={player.name}>{player.name}</span>
          <PlayerMarks player={player} className="text-primary-600" />
        </span>
        <span className="flex min-w-0 gap-2 text-sm leading-tight text-zinc-600 xl:flex-[1.3]">
          <span className={`truncate ${atCrease ? 'font-bold text-primary-700' : ''}`} title={howOut}>{howOut}</span>
          {fall && (
            <span title={`Out at ${fall.runs}/${fall.wicket}, after ${fall.oversText} overs`} className="shrink-0 font-semibold text-red-700 tabular-nums">
              {fall.runs}/{fall.wicket}
              <span className="max-sm:hidden"> ({fall.oversText})</span>
            </span>
          )}
        </span>
      </div>
      {waiting ? (
        // As wide as the figures, so the text lines up with the rows above.
        <span className="w-49.5 shrink-0 max-xl:hidden" />
      ) : (
        <>
          <Figure value={runs} isTop={row.isTop} topLabel="top score" />
          <span className={CELL}>{balls}</span>
          <span className={CELL}>{fours}</span>
          <span className={CELL}>{sixes}</span>
          <span className={`${WIDE_CELL} max-sm:hidden`}>{rate(strikeRate, 0)}</span>
          <RunBar runs={runs} boundaryRuns={row.boundaryRuns} most={most} />
        </>
      )}
    </li>
  );
}

// Beside the page buttons, so it takes no row of its own.
function Total({ innings }) {
  const extras = extrasText(innings);
  return (
    <div className="flex min-h-11 min-w-0 flex-[1.4] items-center justify-end gap-4 rounded-lg bg-primary-50 px-3 leading-tight tabular-nums sm:justify-between">
      <p className="min-w-0 text-sm text-zinc-600 max-sm:hidden">
        <b className="text-ink-950">Extras {innings.extras.total}</b>
        {extras && <span title={extras} className="block truncate">{extras}</span>}
      </p>
      <p className="min-w-0 text-right">
        <b className="font-extrabold text-ink-950">{scoreText(innings)}</b>
        <span className="text-sm text-zinc-600"> ({innings.oversText})</span>
        <span className="block truncate text-sm text-zinc-600">
          <span className="sm:hidden">Extras {innings.extras.total}</span>
          <span className="max-sm:hidden">{innings.runRate !== null && `${rate(innings.runRate, 2)} an over`}</span>
        </span>
      </p>
    </div>
  );
}

function BattingCard({ innings, team, opponent, header, className = '' }) {
  const oneLine = useMediaQuery('(min-width: 80rem)');
  const isShort = useMediaQuery('(max-height: 40rem)');
  const look = teamLook(team, opponent);
  const most = Math.max(1, ...innings.batting.map(({ runs = 0 }) => runs));
  return (
    <Card aria-label={`${team.name} batting`} className={`${CARD} ${className}`}>
      <h2 className="sr-only">{team.name} batting</h2>
      <Band look={look}>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
          <Crest team={team} opponent={opponent} className="h-10 max-md:hidden xl:max-2xl:hidden" />
          {header}
          <span aria-hidden="true" className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 max-md:hidden">
            <span className="h-1.5 w-4 rounded-full bg-highlight-400" /> 4s and 6s
            <span className="ml-1.5 h-1.5 w-4 rounded-full bg-primary-500" /> run
          </span>
        </div>
        {innings.started && (
          <>
            <abbr title="Runs" className="w-10 shrink-0 pr-1 text-right no-underline">R</abbr>
            <abbr title="Balls" className={`${CELL} no-underline`}>B</abbr>
            <abbr title="Fours" className={`${CELL} no-underline`}>4s</abbr>
            <abbr title="Sixes" className={`${CELL} no-underline`}>6s</abbr>
            <abbr title="Strike rate" className={`${WIDE_CELL} no-underline max-sm:hidden`}>SR</abbr>
          </>
        )}
      </Band>
      <div className={BODY}>
        <PagedList
          key={`${innings.side}-${innings.superOver}`}
          label={`${team.name} batters`}
          items={innings.batting}
          row={oneLine ? 2.25 : isShort ? 2.625 : 2.875}
          maxRow={3.25}
          action={innings.started && <Total innings={innings} />}
          renderItem={(row) => <BatterRow key={row.playerId} row={row} most={most} look={look} />}
        />
      </div>
    </Card>
  );
}

function BowlerRow({ row }) {
  const { player, oversText, maidens, runs, wickets, economy, isBowling } = row;
  return (
    <li className={`flex items-center gap-1 border-b border-zinc-100 px-1.5 ${isBowling ? 'bg-primary-50' : ''}`}>
      <span className="flex min-w-0 flex-1 items-center gap-2 font-bold text-ink-950">
        <span className="truncate" title={player.name}>{player.name}</span>
        <PlayerMarks player={player} className="text-primary-600" />
        {isBowling && <span className="sr-only">, bowling now</span>}
      </span>
      <span className={CELL}>{oversText}</span>
      <span className={CELL}>{maidens}</span>
      <span className={CELL}>{runs}</span>
      <Figure value={wickets} isTop={row.isTop} topLabel="best bowling" />
      <span className={WIDE_CELL}>{rate(economy, 1)}</span>
    </li>
  );
}

// header: above the figures. switcher: in place of the heading.
function BowlingCard({ innings, team, opponent, header, switcher, className = '' }) {
  return (
    <Card aria-label={`${team.name} bowling`} className={`${CARD} ${className}`}>
      {header && <div className="shrink-0 px-2.5 py-2">{header}</div>}
      <Band look={teamLook(team, opponent)}>
        {!switcher && <Crest team={team} opponent={opponent} className="mr-1.5 h-7" />}
        <h2 className={switcher ? 'sr-only' : 'min-w-0 flex-1 truncate'}>{team.shortName} bowling</h2>
        {switcher && <div className="min-w-0 flex-1">{switcher}</div>}
        <abbr title="Overs" className={`${CELL} no-underline`}>O</abbr>
        <abbr title="Maidens" className={`${CELL} no-underline`}>M</abbr>
        <abbr title="Runs" className={`${CELL} no-underline`}>R</abbr>
        <abbr title="Wickets" className="w-10 shrink-0 pr-1 text-right no-underline">W</abbr>
        <abbr title="Runs an over" className={`${WIDE_CELL} no-underline`}>Econ</abbr>
      </Band>
      <div className={BODY}>
        {innings.bowling.length === 0 && <p className="py-3 text-zinc-600">No one has bowled yet</p>}
        <PagedList
          key={`${innings.side}-${innings.superOver}`}
          label={`${team.name} bowlers`}
          items={innings.bowling}
          row={2.25}
          maxRow={3}
          renderItem={(row) => <BowlerRow key={row.playerId} row={row} />}
        />
      </div>
    </Card>
  );
}

function OverRow({ over }) {
  return (
    <li className="flex items-center gap-3 border-b border-zinc-100">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-ink-950 text-sm font-extrabold text-white tabular-nums">
        <span className="sr-only">Over </span>
        {over.number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-tight font-bold text-ink-950">{over.bowlers}</p>
        <ol aria-label="Balls" className="mt-1 flex gap-0.5">
          {over.balls.map((ball, index) => {
            const label = ballLabel(ball);
            return (
              <li key={ball.id ?? index} title={describeBall(ball)} className={`grid h-5.5 min-w-0 flex-1 max-w-8 place-items-center overflow-hidden rounded text-xs font-bold tabular-nums ${BALL_TONES[label] ?? 'bg-primary-100 text-ink-950'}`}>
                <span aria-hidden="true">{label}</span>
                <span className="sr-only">{describeBall(ball)}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="shrink-0 text-right leading-tight tabular-nums">
        <b className="text-ink-950">{plural(over.runs, 'run')}</b>
        <span className="block text-sm text-zinc-600">Total {over.totalAfter}</span>
      </p>
    </li>
  );
}

// Newest over first, as that is the one people look for.
function OversCard({ innings, team, opponent, header, switcher, className = '' }) {
  return (
    <Card aria-label="Over by over" className={`${CARD} ${className}`}>
      {header && <div className="shrink-0 px-2.5 py-2">{header}</div>}
      <Band look={teamLook(team, opponent)}>
        <h2 className={switcher ? 'sr-only' : 'py-1'}>Over by over</h2>
        {switcher}
      </Band>
      <div className={BODY}>
        {innings.overs.length === 0 && <p className="py-3 text-zinc-600">No overs yet</p>}
        <PagedList
          key={`${innings.side}-${innings.superOver}`}
          label="Overs"
          items={innings.overs.toReversed()}
          row={3.5}
          maxRow={4}
          renderItem={(over) => <OverRow key={over.number} over={over} />}
        />
      </div>
    </Card>
  );
}

// The best of each innings.
export function StandoutsCard({ match, parts, className = 'flex-1' }) {
  const rows = standouts(parts).flatMap(({ innings, batter, bowler }) => [
    batter && { key: `${innings.side}-bat`, side: innings.side, player: batter.player, figure: `${batter.runs}${batter.status === 'OUT' ? '' : '*'}`, detail: `(${batter.balls})` },
    bowler && { key: `${innings.side}-bowl`, side: otherSide(innings.side), player: bowler.player, figure: `${bowler.wickets}-${bowler.runs}`, detail: `(${bowler.oversText})` },
  ]).filter(Boolean);

  return (
    <Card aria-label="Standouts" className={`flex min-h-0 min-w-0 flex-col max-sm:px-3 max-sm:py-2 ${className}`}>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-primary-100 pb-1.5">
        <h2 className="text-sm font-bold text-primary-700">Standouts</h2>
        {match.manOfTheMatch && (
          <span className="flex min-w-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
            <Award size={12} aria-hidden="true" className="shrink-0 text-amber-500" />
            <span className="truncate">MOTM: {match.manOfTheMatch.name}</span>
          </span>
        )}
      </div>
      {rows.length === 0 && <p className="py-3 text-zinc-600">No runs or wickets yet</p>}
      <PagedList
        label="Standouts"
        items={rows}
        row={2.75}
        maxRow={4.5}
        column={9}
        renderItem={({ key, side, player, figure, detail }) => (
          <li key={key} className="flex items-center gap-2 border-b border-zinc-100">
            <Crest team={match[side]} opponent={side === 'away' ? match.home : undefined} className="h-9" />
            <p className="min-w-0 flex-1 leading-tight">
              <b className="block truncate text-ink-950">{player.name}</b>
              <span className="block truncate text-sm text-zinc-600 tabular-nums">
                <b className="text-base font-extrabold text-ink-950">{figure}</b> {detail}
              </span>
            </p>
          </li>
        )}
      />
    </Card>
  );
}

// Chooses the innings by team, and the super over if there was one.
// byBowling: names the team that bowled. The teams stay in the same places either way.
function InningsSwitch({ match, parts, part, index, isLarge, byBowling = false, onChange }) {
  const hasSuperOver = parts.length > 1;
  const items = parts[part].map(({ side }, key) => {
    const { shortName } = match[byBowling ? otherSide(side) : side];
    return { key, label: isLarge && !hasSuperOver ? `${shortName} innings` : shortName };
  });
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Tabs
        label="Innings"
        items={byBowling ? items.toReversed() : items}
        value={index}
        onChange={(next) => onChange({ part, index: next })}
      />
      {hasSuperOver && (
        <select
          aria-label="Part of the match"
          value={part}
          onChange={(event) => onChange({ part: Number(event.target.value), index: 0 })}
          className="h-11 shrink-0 rounded-control bg-white px-2.5 font-semibold text-ink-950"
        >
          {parts.map((_, number) => (
            <option key={number} value={number}>
              {number === 0 ? 'Match' : parts.length === 2 ? 'Super over' : `Super over ${number}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

// While play goes on, the innings being played. After that, the first one.
function openingChoice(match, parts) {
  if (match.result) return { part: 0, index: 0 };
  const part = parts.length - 1;
  return { part, index: parts[part][1].started && parts[part][1].batters.length > 0 ? 1 : 0 };
}

const SMALL_VIEWS = [
  { key: 'match', label: 'Match' },
  { key: 'batting', label: 'Batting' },
  { key: 'bowling', label: 'Bowling' },
  { key: 'overs', label: 'Overs' },
];

// Room for a whole innings at once.
export const useIsLarge = () => useMediaQuery('(min-width: 80rem), (min-width: 40rem) and (min-height: 60rem)');

// The figures of one innings, with a switch between them. view: batting, bowling or overs, for small screens.
// Large screens show all three.
export function InningsCards({ match, parts, view }) {
  const [chosen, setChosen] = useState(null);
  const [side, setSide] = useState('bowling');
  const isLarge = useIsLarge();
  const isTall = useMediaQuery('(min-height: 50rem)');

  const { part, index } = chosen && parts[chosen.part] ? chosen : openingChoice(match, parts);
  const innings = parts[part][index];
  const batting = match[innings.side];
  const bowling = match[otherSide(innings.side)];
  const lookOf = (side) => (side === 'away' ? match.home : undefined);
  const battingProps = { innings, team: batting, opponent: lookOf(innings.side) };
  const bowlingProps = { innings, team: bowling, opponent: lookOf(otherSide(innings.side)) };
  const switchProps = { match, parts, part, index, isLarge, onChange: setChosen };
  const header = <InningsSwitch {...switchProps} />;

  if (isLarge) {
    const switcher = !isTall && (
      <Tabs label="Bowling or overs" tone="card" items={SMALL_VIEWS.slice(2)} value={side} onChange={setSide} />
    );
    return (
      <div className="grid min-h-0 flex-1 gap-4 max-xl:grid-rows-[5fr_3fr] xl:grid-cols-[1.6fr_1fr] short:gap-2.5">
        <BattingCard {...battingProps} header={header} />
        <div className="flex min-h-0 min-w-0 gap-4 xl:flex-col">
          {(isTall || side === 'bowling') && <BowlingCard {...bowlingProps} header={switcher} className="flex-1" />}
          {(isTall || side === 'overs') && <OversCard {...bowlingProps} header={switcher} className="flex-1" />}
        </div>
      </div>
    );
  }

  if (view === 'batting') return <BattingCard {...battingProps} header={header} className="flex-1" />;
  if (view === 'bowling') return <BowlingCard {...bowlingProps} switcher={<InningsSwitch {...switchProps} byBowling />} className="flex-1" />;
  return <OversCard {...battingProps} switcher={header} className="flex-1" />;
}

// The match once play has started. Large screens show the whole innings at once, under the banner.
// Small screens show one part at a time, so each gets the full height.
export function Scorecard({ match, path, banner }) {
  const { data, error } = useResource(`${path}/events`);
  const parts = useMemo(() => (data ? buildScorecard(match, data.log) : null), [match, data]);
  const [view, setView] = useState('match');
  const isLarge = useIsLarge();

  if (!parts || isLarge) {
    return (
      <>
        {banner}
        {parts ? <InningsCards match={match} parts={parts} /> : error ? <FormError>{error.message}</FormError> : <Loading />}
      </>
    );
  }

  return (
    <>
      <Tabs label="Scorecard" tone="surface" items={SMALL_VIEWS} value={view} onChange={setView} />
      {view === 'match' ? (
        <>
          {banner}
          <StandoutsCard match={match} parts={parts} />
        </>
      ) : (
        <InningsCards match={match} parts={parts} view={view} />
      )}
    </>
  );
}
