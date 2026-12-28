import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PagedList } from '../../components/PagedList.jsx';
import { plural } from '../../lib/format.js';
import { niceTicks, oversData, raceData } from './chartData.js';

const COLOURS = { first: 'var(--chart-1)', second: 'var(--chart-2)' };
const NAMES = ['first', 'second'];
// Around marks that touch others, in the colour of the panel behind them.
const RING = { stroke: 'var(--primary-700)', strokeWidth: 2 };
const TICK = { fill: '#e4e4e7', fontSize: 12 };
const AXIS = { tick: TICK, tickLine: false, axisLine: { stroke: 'rgb(255 255 255 / 0.3)' } };
const MARGIN = { top: 26, right: 14, bottom: 0, left: 0 };
const TALLEST = 4;

function Key({ teams }) {
  return (
    <ul aria-label="Colours" className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-zinc-200">
      {NAMES.map((name, index) => (
        <li key={name} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-1 w-4 rounded-full" style={{ background: COLOURS[name] }} />
          {teams[index].shortName}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-red-500" /> Wicket
      </li>
    </ul>
  );
}

// A chart on the dark panel. tabs: in place of the title, to switch what is shown.
function Panel({ title, tabs, teams, children }) {
  return (
    <section aria-label={title} className="on-primary flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-2xl bg-primary-700 px-3 py-2.5 text-white shadow-lg shadow-ink-950/20 sm:px-4">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <h2 className={tabs ? 'sr-only' : 'font-extrabold'}>{title}</h2>
        {tabs}
        <Key teams={teams} />
      </div>
      {children}
    </section>
  );
}

function Tip({ title, rows }) {
  return (
    <div className="rounded-lg bg-white px-3 py-2 text-sm leading-snug text-ink-950 shadow-lg">
      <p className="font-semibold text-zinc-600">{title}</p>
      {rows.map(({ name, team, text }) => (
        <p key={name} className="flex items-center gap-2 tabular-nums">
          <span className="h-1 w-3 rounded-full" style={{ background: COLOURS[name] }} />
          <b className="font-extrabold">{text}</b> {team}
        </p>
      ))}
    </div>
  );
}

const wicketsText = (count) => (count > 0 ? `, ${plural(count, 'wicket')}` : '');

function Empty() {
  return <p className="grid flex-1 place-items-center text-zinc-200">The chart starts with the first ball</p>;
}

// The drawing never holds its space open, so the panel can shrink with the window.
function Plot({ children }) {
  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

// Rain can cut both innings, and then the chart ends sooner.
const longest = (innings, rules) => Math.max(...innings.map(({ limits }) => (limits ?? innings[0].limits ?? rules).oversPerInnings));

// Each team's score as it grew. The upper line is ahead at that point.
export function WormChart({ innings, teams, rules }) {
  const { ballsPerOver } = rules;
  const oversPerInnings = longest(innings, rules);
  const rows = raceData(innings, ballsPerOver);
  const last = NAMES.map((name) => rows.findLast((row) => row[name] !== undefined));
  const ticks = niceTicks(Math.max(0, ...rows.flatMap(({ first = 0, second = 0 }) => [first, second])));
  const lastBall = oversPerInnings * ballsPerOver;
  // The name goes above its line, unless the other line passes there.
  function labelPlace(index) {
    const { ball, [NAMES[index]]: runs } = last[index];
    const other = rows[ball][NAMES[1 - index]];
    const isBelow = other !== undefined && (runs < other || (runs === other && index === 1));
    const atStart = ball < lastBall * (isBelow ? 0.8 : 0.15);
    return { dy: isBelow ? 20 : -10, textAnchor: atStart ? 'start' : 'end' };
  }
  const everyOvers = Math.max(1, Math.ceil(oversPerInnings / 10));
  const overTicks = Array.from({ length: Math.floor(oversPerInnings / everyOvers) + 1 }, (_, index) => index * everyOvers * ballsPerOver);

  // A red mark where a wicket fell, and the team's name where its line has got to.
  const mark = (name, index) =>
    function Mark({ cx, cy, payload }) {
      const isLast = payload.ball === last[index]?.ball;
      const isWicket = payload[`${name}Wickets`] > 0;
      if (cy === null || cy === undefined || (!isWicket && !isLast)) return <g key={`${name}-${payload.ball}`} />;
      return (
        <g key={`${name}-${payload.ball}`}>
          <circle cx={cx} cy={cy} r={isWicket ? 5 : 4.5} fill={isWicket ? '#ef4444' : COLOURS[name]} {...RING} />
          {isLast && (
            <text x={cx} y={cy} {...labelPlace(index)} fill="#fff" fontSize="13" fontWeight="800">
              {teams[index].shortName} {payload[name]}
            </text>
          )}
        </g>
      );
    };

  if (rows.length === 0) return <Empty />;
  return (
    <Plot>
        <LineChart data={rows} margin={MARGIN}>
          <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 0.14)" />
          <XAxis dataKey="ball" type="number" domain={[0, lastBall]} ticks={overTicks} tickFormatter={(ball) => ball / ballsPerOver} height={22} {...AXIS} />
          <YAxis ticks={ticks} domain={[0, ticks.at(-1)]} width={34} {...AXIS} axisLine={false} />
          <Tooltip
            cursor={{ stroke: 'rgb(255 255 255 / 0.5)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload;
              const shown = NAMES.flatMap((name, index) => (row[name] === undefined ? [] : [{ name, team: teams[index].shortName, text: `${row[name]}${wicketsText(row[`${name}Wickets`])}` }]));
              return <Tip title={`After ${row.over} overs`} rows={shown} />;
            }}
          />
          {NAMES.map((name, index) => (
            <Line key={name} dataKey={name} name={teams[index].shortName} stroke={COLOURS[name]} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" dot={mark(name, index)} activeDot={{ r: 5, ...RING }} isAnimationActive={false} />
          ))}
        </LineChart>
      </Plot>
  );
}

// A column rounded at its far end, with a mark for each wicket beyond it.
function Column({ x, y, width, height, fill, wickets, isDown }) {
  const top = Math.min(y, y + height);
  const length = Math.abs(height);
  if (!Number.isFinite(top)) return null;
  const round = Math.min(4, width / 2, length);
  const [base, end, sign] = isDown ? [top, top + length, 1] : [top + length, top, -1];
  return (
    <g>
      <path fill={fill} d={`M${x} ${base}V${end - sign * round}Q${x} ${end} ${x + round} ${end}H${x + width - round}Q${x + width} ${end} ${x + width} ${end - sign * round}V${base}Z`} />
      {Array.from({ length: Math.min(TALLEST, wickets) }, (_, index) => (
        <circle key={index} cx={x + width / 2} cy={end + sign * (7 + index * 9)} r="4" fill="#ef4444" />
      ))}
    </g>
  );
}

// Runs in each over: the first team's columns stand up and the second team's hang below, over against over.
export function OversChart({ innings, teams, rules }) {
  const rows = oversData(innings);
  const steps = niceTicks(Math.max(0, ...rows.flatMap(({ first = 0, second = 0 }) => [first, second])), 3);
  const ticks = [...steps.slice(1).map((value) => -value).reverse(), ...steps];
  const data = Array.from({ length: longest(innings, rules) }, (_, index) => {
    const row = rows[index] ?? { over: index + 1 };
    return { ...row, below: row.second === undefined ? undefined : -row.second };
  });

  if (rows.length === 0) return <Empty />;
  return (
    <Plot>
        <BarChart data={data} stackOffset="sign" margin={{ ...MARGIN, bottom: 6 }} barCategoryGap="18%">
          <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 0.14)" />
          <XAxis dataKey="over" height={22} {...AXIS} axisLine={false} />
          <YAxis ticks={ticks} domain={[ticks[0], ticks.at(-1)]} tickFormatter={Math.abs} width={34} {...AXIS} axisLine={false} />
          <Tooltip
            cursor={{ fill: 'rgb(255 255 255 / 0.1)', stroke: 'none' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload;
              if (!active || !row) return null;
              const shown = NAMES.flatMap((name, index) => (row[name] === undefined ? [] : [{ name, team: teams[index].shortName, text: `${plural(row[name], 'run')}${wicketsText(row[`${name}Wickets`])}` }]));
              return shown.length > 0 && <Tip title={`Over ${row.over}`} rows={shown} />;
            }}
          />
          <ReferenceLine y={0} stroke="rgb(255 255 255 / 0.6)" />
          <Bar dataKey="first" stackId="over" fill={COLOURS.first} maxBarSize={24} isAnimationActive={false} shape={(props) => <Column {...props} wickets={props.payload.firstWickets} />} />
          <Bar dataKey="below" stackId="over" fill={COLOURS.second} maxBarSize={24} isAnimationActive={false} shape={(props) => <Column {...props} wickets={props.payload.secondWickets} isDown />} />
        </BarChart>
      </Plot>
  );
}

// The same figures as the charts, as text.
export function OversTable({ innings, teams }) {
  const rows = oversData(innings);
  if (rows.length === 0) return <Empty />;
  const cell = (row, name) => (
    <span className="flex-1 text-right">
      {row[name] !== undefined && (
        <>
          <b className="font-extrabold">{row[name]}</b>
          <span className="text-sm text-zinc-200">
            {wicketsText(row[`${name}Wickets`])}, total {row[`${name}Total`]}
          </span>
        </>
      )}
    </span>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col tabular-nums">
      <p className="flex shrink-0 border-b border-white/30 pb-1 text-sm font-bold text-highlight-400">
        <span className="w-12">Over</span>
        {teams.map(({ id, shortName }) => (
          <span key={id} className="flex-1 text-right">{shortName}</span>
        ))}
      </p>
      <PagedList
        label="Runs in each over"
        items={rows}
        row={2.25}
        maxRow={2.75}
        renderItem={(row) => (
          <li key={row.over} className="flex items-center border-b border-white/15 max-sm:text-sm">
            <span className="w-12 font-bold">{row.over}</span>
            {cell(row, 'first')}
            {cell(row, 'second')}
          </li>
        )}
      />
    </div>
  );
}

export const CHARTS = {
  worm: { title: 'Worm: how the scores grew', Chart: WormChart },
  overs: { title: 'Manhattan: runs in each over', Chart: OversChart },
  numbers: { title: 'Runs in each over', Chart: OversTable },
};

// kind: worm, overs or numbers. The charts show the match itself, without super overs.
export function ChartPanel({ kind, match, parts, tabs }) {
  const { title, Chart } = CHARTS[kind];
  const innings = parts[0];
  const teams = innings.map(({ side }) => match[side]);
  return (
    <Panel title={title} tabs={tabs} teams={teams}>
      <Chart innings={innings} teams={teams} rules={match.rules} />
    </Panel>
  );
}
