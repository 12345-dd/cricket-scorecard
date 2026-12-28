import { extraOversRule } from './bowling.limits.js';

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
