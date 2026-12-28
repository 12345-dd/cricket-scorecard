import { INNINGS_END } from './events.js';

export const NO_RESULT = Object.freeze({ type: 'NO_RESULT', winner: null, margin: null });

// What the second innings needs to know about the first.
// If rain ended the first innings, the second has as many overs as the first had begun.
export function chaseSetup({ runs, penaltyRunsConceded, resources, limits, endReason, legalBalls, ballsPerOver }) {
  const overs = endReason === INNINGS_END.STOPPED ? Math.ceil(legalBalls / ballsPerOver) : limits.oversPerInnings;
  return { target: runs + 1, penaltyRuns: penaltyRunsConceded, overs, firstResources: resources };
}

// Penalty runs given away by the chasing side are added to the first innings.
// After rain, it is the par score: one less than the target.
export const finalFirstTotal = (first, second) =>
  second.revised ? second.target - 1 : first.runs + second.penaltyRunsConceded;

// Takes InningsSnapshots. Returns null while the match is still undecided.
export function computeMatchResult(first, second = null) {
  if ([first, second].some((innings) => innings?.endReason === INNINGS_END.ABANDONED)) {
    return NO_RESULT;
  }
  if (second?.status !== 'COMPLETED') return null;

  const firstTotal = finalFirstTotal(first, second);
  // Kept with the result, so it can say how the target was set.
  const method = second.revised && { method: second.revised };
  if (second.runs > firstTotal && second.endReason === INNINGS_END.STOPPED) {
    return { type: 'WIN', winner: 'SECOND', margin: { runs: second.runs - firstTotal }, ...method };
  }
  if (second.runs > firstTotal) {
    return {
      ...method,
      type: 'WIN',
      winner: 'SECOND',
      margin: { wickets: second.wicketsInHand, ballsRemaining: second.ballsRemaining },
    };
  }
  if (second.runs < firstTotal) {
    return { type: 'WIN', winner: 'FIRST', margin: { runs: firstTotal - second.runs }, ...method };
  }
  return { type: 'TIE', winner: null, margin: null, ...method };
}

// Ties and abandoned matches share the points.
export function pointsForResult(result, { win = 2, shared = 1, loss = 0 } = {}) {
  if (result.type !== 'WIN') return { first: shared, second: shared };
  return result.winner === 'FIRST' ? { first: win, second: loss } : { first: loss, second: win };
}
