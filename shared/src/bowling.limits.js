// How many overs each bowler may bowl. maxOversPerBowler is the usual limit, or null for none.
// A few bowlers (extraBowlers) may go past it, up to extraBowlerOvers.

// Rules saved before this option existed have neither field, which means nobody may.
export const extraOversRule = ({ maxOversPerBowler, extraBowlers = 0, extraBowlerOvers = null }) =>
  maxOversPerBowler !== null && extraBowlers > 0 && extraBowlerOvers > maxOversPerBowler
    ? { bowlers: extraBowlers, overs: extraBowlerOvers }
    : null;

// The rules once an innings is cut to this many overs. Each bowler's limit shrinks in step.
export function withOvers(rules, overs) {
  const inStep = (limit) => (limit === null || limit === undefined ? limit : Math.ceil((limit * overs) / rules.oversPerInnings));
  return { ...rules, oversPerInnings: overs, maxOversPerBowler: inStep(rules.maxOversPerBowler), extraBowlerOvers: inStep(rules.extraBowlerOvers) };
}

// The most overs this many players can bowl between them.
export function bowlingCapacity(rules, players) {
  if (rules.maxOversPerBowler === null) return Infinity;
  const extra = extraOversRule(rules);
  const extraOvers = extra ? Math.min(players, extra.bowlers) * (extra.overs - rules.maxOversPerBowler) : 0;
  return players * rules.maxOversPerBowler + extraOvers;
}

// The fewest players who can bowl every over within the limits.
export function minimumSide(rules) {
  let players = 2;
  while (bowlingCapacity(rules, players) < rules.oversPerInnings) players += 1;
  return players;
}

const lastCompletedOver = (overs) => overs.findLast((over) => over.complete);
const oversOf = (overs, playerId) => overs.filter(({ bowlerIds }) => bowlerIds.includes(playerId)).length;
// A part over uses up a full over of the bowler's quota, once the over is complete.
const oversUsed = (overs, playerId) => oversOf(overs.filter(({ complete }) => complete), playerId);

// Whether one more over takes the bowler past the usual limit, using up a place among the extra bowlers.
export const isExtraOver = ({ rules, overs }, playerId) =>
  extraOversRule(rules) !== null && oversUsed(overs, playerId) === rules.maxOversPerBowler;

// Why this player cannot bowl now, as { code, message }, or null. Works with a snapshot's overs too.
export function bowlerProblem({ rules, overs }, playerId) {
  if (lastCompletedOver(overs)?.bowlerIds.includes(playerId)) {
    return { code: 'CONSECUTIVE_OVERS', message: 'A bowler cannot bowl in two overs in a row' };
  }
  const { maxOversPerBowler } = rules;
  const used = oversUsed(overs, playerId);
  if (maxOversPerBowler === null || used < maxOversPerBowler) return null;

  const problem = { code: 'BOWLER_QUOTA', message: `Bowler has already bowled ${used} overs` };
  const extra = extraOversRule(rules);
  if (!extra || used >= extra.overs) return problem;
  const others = new Set(overs.flatMap(({ bowlerIds }) => bowlerIds).filter((id) => id !== playerId));
  const placesTaken = [...others].filter((id) => oversOf(overs, id) > maxOversPerBowler).length;
  return placesTaken < extra.bowlers ? null : problem;
}
