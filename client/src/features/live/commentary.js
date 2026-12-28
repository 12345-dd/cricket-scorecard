import { DELIVERY_KIND, INNINGS_END, RUNS_FROM } from '@cricket/shared';
import { plural } from '../../lib/format.js';
import { ballLabel } from '../scoring/ball.js';
import { otherSide, resultText, scoreText } from '../matches/score.js';

const { WIDE, NO_BALL } = DELIVERY_KIND;
const { BAT, BYE } = RUNS_FROM;
const MILESTONE = 50;

const ENDINGS = {
  [INNINGS_END.TARGET_REACHED]: 'Target reached',
  [INNINGS_END.ALL_OUT]: 'All out',
  [INNINGS_END.OVERS_COMPLETE]: 'Overs finished',
  [INNINGS_END.STOPPED]: 'Play stopped early',
  [INNINGS_END.ABANDONED]: 'Match abandoned',
};

// The highest fifty passed between two scores, or null.
function passed(before, after) {
  const reached = Math.floor(after / MILESTONE) * MILESTONE;
  return reached > 0 && before < reached ? reached : null;
}

function whatHappened({ kind, runs, runsFrom, boundary, total, wallZoneId }, rules) {
  if (kind === WIDE) return runs > 0 ? `Wide, ${total} runs in all` : 'Wide';
  const start = kind === NO_BALL ? 'No-ball, ' : '';
  const say = (text) => start + (start ? text : text[0].toUpperCase() + text.slice(1));
  if (runsFrom !== BAT) return say(plural(runs, runsFrom === BYE ? 'bye' : 'leg bye'));
  const wall = rules.wallZones.find(({ id }) => id === wallZoneId);
  if (wall) return say(`${wall.label} hit for ${plural(wall.runs, 'run')}${runs > 0 ? `, and ${runs} run` : ''}`);
  if (boundary) return say(runs === 6 ? 'six!' : 'four!');
  return say(runs === 0 ? 'no run' : plural(runs, 'run'));
}

function inningsItems(match, innings, chase) {
  const { rules } = match;
  const team = match[innings.side];
  const key = `${innings.side}-${innings.superOver}`;
  const people = new Map([...match.sides.home, ...match.sides.away].map(({ id, name }) => [id, name]));
  const rowOf = (id) => innings.batting.find(({ playerId }) => playerId === id);
  const outText = (id) => {
    const { player, howOut, runs, balls } = rowOf(id);
    return `${player.name} is out, ${howOut}, for ${runs} (${balls})`;
  };
  const items = [{ key: `${key}-start`, type: 'note', side: innings.side, title: `${team.name} are batting`, text: innings.superOver ? 'Super over' : innings.startTarget ? `They need ${innings.startTarget} to win` : 'First innings' }];

  // Wickets that fell between balls, such as a run out before the ball is bowled.
  let fallen = 0;
  function fallsUpTo(wickets, place) {
    for (; fallen < wickets; fallen += 1) {
      const fall = innings.fallOfWickets[fallen];
      items.push({ key: `${key}-w${fall.wicket}`, type: 'wicket', side: innings.side, place, label: 'W', title: 'Wicket', text: outText(fall.playerId), score: scoreText({ runs: fall.runs, wickets: fall.wicket }) });
    }
  }

  // Rain, told before the first ball bowled after it.
  let told = 0;
  let bowled = 0;
  function rainUpTo(balls) {
    for (; told < innings.revisions.length && innings.revisions[told].ballsBowled <= balls; told += 1) {
      const { overs, isFewer, target } = innings.revisions[told];
      const aim = target !== null && `New target ${target}`;
      items.push({ key: `${key}-rain${told}`, type: 'note', side: innings.side, title: isFewer ? `Cut to ${plural(overs, 'over')}` : aim, text: (isFewer && aim) || 'Rain or bad light' });
    }
  }

  const made = new Map();
  let total = 0;
  let legalBalls = 0;
  for (const over of innings.overs) {
    for (const [index, ball] of over.balls.entries()) {
      rainUpTo(bowled);
      bowled += 1;
      fallsUpTo(ball.wicketsAfter - (ball.wicket ? 1 : 0), innings.fallOfWickets[fallen]?.oversText);
      const inOver = legalBalls - (over.number - 1) * rules.ballsPerOver;
      const batter = people.get(ball.strikerId);
      const before = made.get(ball.strikerId) ?? 0;
      const after = before + (ball.kind !== WIDE && ball.runsFrom === BAT ? ball.total - (ball.kind === NO_BALL ? rules.noBallRuns : 0) : 0);
      made.set(ball.strikerId, after);
      const batterMark = passed(before, after);
      const teamMark = passed(total, ball.totalAfter);
      const extraText = ball.wicket && (ball.total > 0 || ball.kind !== DELIVERY_KIND.LEGAL) ? ` ${whatHappened(ball, rules)}.` : '';
      items.push({
        key: `${key}-${over.number}-${index}`,
        type: ball.wicket ? 'wicket' : 'ball',
        side: innings.side,
        // A wide or no-ball has the number of the ball that is bowled again.
        place: `${over.number - 1}.${inOver + 1}`,
        label: ballLabel(ball),
        title: `${people.get(ball.bowlerId)} to ${batter}`,
        text: ball.wicket ? `${outText(ball.playerOutId)}.${extraText}` : whatHappened(ball, rules),
        mark: [batterMark && `${batter} reaches ${batterMark}`, teamMark && `${teamMark} up for ${team.shortName}`].filter(Boolean).join('. '),
        score: scoreText({ runs: ball.totalAfter, wickets: ball.wicketsAfter }),
      });
      if (ball.wicket) fallen += 1;
      total = Math.max(total, ball.totalAfter);
      legalBalls = ball.legalBallsAfter;
    }
    if (over.complete) {
      items.push({
        key: `${key}-${over.number}-end`, type: 'over', side: innings.side, title: `End of over ${over.number}`,
        text: [plural(over.runs, 'run'), over.wickets > 0 && plural(over.wickets, 'wicket'), over.bowlers].filter(Boolean).join(', '),
        // Not the over’s own total, which also counts what happens before the next over.
        score: scoreText({ runs: over.balls.at(-1).totalAfter, wickets: over.balls.at(-1).wicketsAfter }),
      });
    }
  }
  rainUpTo(bowled);
  fallsUpTo(innings.fallOfWickets.length, innings.oversText);

  if (innings.endReason) {
    const chaser = match[otherSide(innings.side)].name;
    const next = chase?.started && `${chaser} need ${chase.startTarget} to win`;
    items.push({
      key: `${key}-end`, type: 'note', side: innings.side, title: `${team.shortName} finish on ${scoreText(innings)} (${innings.oversText})`,
      text: [ENDINGS[innings.endReason] ?? 'Innings closed', next].filter(Boolean).join('. '),
    });
  }
  return items;
}

// The match told ball by ball, newest first. parts: from buildScorecard.
export function buildCommentary(match, parts) {
  const items = parts.flatMap((part) => part.filter(({ started, batters }) => started && batters.length > 0).map((innings) => inningsItems(match, innings, innings === part[0] ? part[1] : null))).flat();
  if (match.result) items.push({ key: 'result', type: 'note', title: resultText(match.result, match), text: 'End of the match' });
  return items.reverse();
}
