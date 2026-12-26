import { INNINGS_END } from './events.js';

const NO_RESULT = { type: 'NO_RESULT', winner: null, margin: null };

// Takes InningsSnapshots. Returns null while the match is still undecided.
export function computeMatchResult(first, second = null) {
  if ([first, second].some((innings) => innings?.endReason === INNINGS_END.ABANDONED)) {
    return NO_RESULT;
  }
  if (second?.status !== 'COMPLETED') return null;

  if (second.runs > first.runs) {
    return {
      type: 'WIN',
      winner: 'SECOND',
      margin: { wickets: second.wicketsInHand, ballsRemaining: second.ballsRemaining },
    };
  }
  if (second.runs < first.runs) {
    return { type: 'WIN', winner: 'FIRST', margin: { runs: first.runs - second.runs } };
  }
  return { type: 'TIE', winner: null, margin: null };
}

// Ties and abandoned matches share the points.
export function pointsForResult(result, { win = 2, shared = 1, loss = 0 } = {}) {
  if (result.type !== 'WIN') return { first: shared, second: shared };
  return result.winner === 'FIRST' ? { first: win, second: loss } : { first: loss, second: win };
}
