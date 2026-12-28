import { Crest } from '../../components/Crest.jsx';
import { PlateText } from '../../components/PlateText.jsx';
import { Stage } from '../../components/Stage.jsx';
import { Button } from '../../components/Button.jsx';
import { plural } from '../../lib/format.js';
import { otherSide, scoreText, TARGET_NAMES } from '../matches/score.js';
import { topBatter, topBowler } from '../matches/scorecard.js';
import { Panel } from './Panel.jsx';

function Best({ team, opponent, name, figure, detail }) {
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-xl bg-primary-50 px-3 py-2">
      <Crest team={team} opponent={opponent} className="h-9" />
      <p className="min-w-0 flex-1 leading-tight">
        <b className="block truncate text-ink-950">{name}</b>
        <span className="text-sm text-zinc-600 tabular-nums">
          <b className="text-base font-extrabold text-ink-950">{figure}</b> {detail}
        </span>
      </p>
    </li>
  );
}

// Between the two innings: what the chasing side needs, and who did best so far.
export function BreakPanel({ match, first, innings, rules, nameOf, undoButton, onStart }) {
  const chasing = match[innings.side];
  const lookAgainst = (side) => (side === 'away' ? match.home : undefined);
  const balls = rules.oversPerInnings * rules.ballsPerOver;
  const rate = (innings.target * rules.ballsPerOver) / balls;
  const batter = topBatter(first.batters);
  const bowler = topBowler(first.bowlers);
  const setting = first.side;
  const bowled = otherSide(setting);

  return (
    <Panel title={innings.superOver ? 'Super over, halfway' : 'Innings break'} detail={`${match[setting].name} made ${scoreText(first)}`}>
      <Stage className="flex-1 gap-3 p-4 sm:gap-4 short:gap-1.5 short:p-2">
        <Crest team={chasing} opponent={lookAgainst(innings.side)} className="h-24 motion-safe:animate-pop max-sm:hidden short:hidden" />
        <p className="font-bold text-highlight-400 sm:text-lg">{TARGET_NAMES[innings.revised] ?? 'Target'}</p>
        <PlateText value={innings.target} tone="highlight" size="md" />
        <p className="px-2 leading-snug font-semibold sm:text-lg">
          {chasing.name} need {plural(innings.target, 'run')} from {plural(balls, 'ball')}
        </p>
        <p className="text-sm text-zinc-200 tabular-nums sm:text-base">That’s {rate.toFixed(2)} an over</p>
      </Stage>
      {(batter || bowler) && (
        <ul aria-label="Best so far" className="grid shrink-0 gap-2 sm:grid-cols-2 max-sm:short:hidden">
          {batter && <Best team={match[setting]} opponent={lookAgainst(setting)} name={nameOf(batter.playerId)} figure={plural(batter.runs, 'run')} detail={`off ${plural(batter.balls, 'ball')}`} />}
          {bowler && <Best team={match[bowled]} opponent={lookAgainst(bowled)} name={nameOf(bowler.playerId)} figure={plural(bowler.wickets, 'wicket')} detail={`for ${plural(bowler.runs, 'run')}`} />}
        </ul>
      )}
      <div className="grid shrink-0 grid-cols-2 gap-2">
        {undoButton}
        <Button variant="accent" onClick={onStart}>
          Start the chase
        </Button>
      </div>
    </Panel>
  );
}
