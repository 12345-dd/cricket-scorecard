const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The rules in plain words, for organizers, captains and spectators.
export function describeRules(rules) {
  const freeHit = rules.freeHitOnNoBall ? ', then a free hit' : '';
  const wide = rules.rebowlWides ? 'bowled again' : 'counts as a ball';

  return [
    `${count(rules.playersPerSide, 'player')} a side`,
    `${count(rules.oversPerInnings, 'over')} an innings, ${rules.ballsPerOver} balls an over`,
    rules.maxOversPerBowler === null
      ? 'No limit on overs per bowler'
      : `Each bowler can bowl ${count(rules.maxOversPerBowler, 'over')}`,
    `Wide: ${count(rules.wideRuns, 'run')}, ${wide}`,
    `No-ball: ${count(rules.noBallRuns, 'run')}, bowled again${freeHit}`,
    rules.lastManStands && 'Last man stands: the last batter bats alone, in even runs only',
    rules.wicketPenaltyRuns > 0 &&
      `Each wicket takes ${count(rules.wicketPenaltyRuns, 'run')} off the total`,
    ...rules.wallZones.map((wall) => `${wall.label}: ${count(wall.runs, 'run')}`),
  ].filter(Boolean);
}
