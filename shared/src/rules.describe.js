import { extraOversRule } from './bowling.limits.js';
import { FORMAT } from './format.js';

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function bowlingLimit(rules) {
  if (rules.maxOversPerBowler === null) return 'No limit on overs per bowler';
  const extra = extraOversRule(rules);
  const most = `Each bowler can bowl ${count(rules.maxOversPerBowler, 'over')}`;
  return extra ? `${most}, but ${extra.bowlers} can bowl ${extra.overs}` : most;
}

// The rules in plain words, for organizers, captains and spectators: [{ key, text }].
export function ruleLines(rules) {
  const freeHit = rules.freeHitOnNoBall ? ', then a free hit' : '';
  const wide = rules.rebowlWides ? 'bowled again' : 'counts as a ball';

  return [
    { key: 'players', text: `${count(rules.playersPerSide, 'player')} a side` },
    { key: 'overs', text: `${count(rules.oversPerInnings, 'over')} an innings, ${rules.ballsPerOver} balls an over` },
    { key: 'bowling', text: bowlingLimit(rules) },
    { key: 'wide', text: `Wide: ${count(rules.wideRuns, 'run')}, ${wide}` },
    { key: 'noBall', text: `No-ball: ${count(rules.noBallRuns, 'run')}, bowled again${freeHit}` },
    rules.lastManStands && { key: 'lastMan', text: 'Last man stands: the last batter bats alone, in even runs only' },
    rules.wicketPenaltyRuns > 0 && {
      key: 'wicket',
      text: `Each wicket takes ${count(rules.wicketPenaltyRuns, 'run')} off the total`,
    },
    ...rules.wallZones.map((wall) => ({ key: 'wall', text: `${wall.label}: ${count(wall.runs, 'run')}` })),
  ].filter(Boolean);
}

export const describeRules = (rules) => ruleLines(rules).map(({ text }) => text);

// Every rule with its number and what it means: [{ key, title, items: [{ key, value, title, text }] }].
// value is short enough for a scoreboard plate.
export function ruleBoard({ rules, points, format }) {
  const extra = extraOversRule(rules);
  const limit = rules.maxOversPerBowler;
  const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
  const sections = [
    {
      key: 'match',
      title: 'The match',
      items: [
        { key: 'players', value: `${rules.playersPerSide}`, title: 'Players a side', text: `${count(rules.lastManStands ? rules.playersPerSide : rules.playersPerSide - 1, 'wicket')} to bowl a team out` },
        { key: 'overs', value: `${rules.oversPerInnings}`, title: rules.oversPerInnings === 1 ? 'Over each' : 'Overs each', text: `Each team bats once, for ${count(rules.oversPerInnings * rules.ballsPerOver, 'ball')}` },
        { key: 'balls', value: `${rules.ballsPerOver}`, title: 'Balls an over', text: 'Then the bowler changes' },
        limit === null
          ? { key: 'bowling', value: '–', title: 'No bowling limit', text: 'But never two overs in a row' }
          : { key: 'bowling', value: `${limit}`, title: limit === 1 ? 'Over a bowler' : 'Overs a bowler', text: 'At most, and never two in a row' },
        { key: 'rain', value: 'DLS', title: 'If it rains', text: 'Overs are cut and the target is worked out again' },
        extra && { key: 'extraBowlers', value: `${extra.overs}`, title: `Overs for ${count(extra.bowlers, 'bowler')}`, text: `${extra.bowlers === 1 ? 'One bowler' : 'Two bowlers'} in each team can bowl this many` },
      ],
    },
    {
      key: 'extras',
      title: 'Runs and extras',
      items: [
        { key: 'wide', value: signed(rules.wideRuns), title: 'Wide', text: rules.rebowlWides ? 'And the ball is bowled again' : 'And it counts as one of the over’s balls' },
        { key: 'noBall', value: signed(rules.noBallRuns), title: 'No-ball', text: `Bowled again${rules.freeHitOnNoBall ? ', and the next ball is a free hit' : ', with no free hit'}` },
        rules.wicketPenaltyRuns > 0 && { key: 'wicket', value: `−${rules.wicketPenaltyRuns}`, title: 'Losing a wicket', text: 'Taken off the batting team’s total' },
        rules.lastManStands && { key: 'lastMan', value: '1', title: 'Last man stands', text: 'Bats on alone, in even runs only' },
        ...rules.wallZones.map((wall) => ({ key: `wall-${wall.id}`, value: signed(wall.runs), title: wall.label, text: 'When the ball hits this wall' })),
      ],
    },
    format.type !== FORMAT.KNOCKOUT && {
      key: 'points',
      title: 'Points',
      items: [
        { key: 'win', value: `${points.win}`, title: 'For a win', text: 'A super over win counts too' },
        { key: 'shared', value: `${points.shared}`, title: 'Tie or no result', text: 'Each team gets this' },
        { key: 'loss', value: `${points.loss}`, title: 'For a loss', text: points.loss === 0 ? 'Nothing for losing' : 'Just for playing' },
        { key: 'level', value: '=', title: 'Level on points', text: 'The better net run rate is higher' },
      ],
    },
  ];
  return sections.filter(Boolean).map((section) => ({ ...section, items: section.items.filter(Boolean) }));
}
