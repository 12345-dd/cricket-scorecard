import { describe, expect, it } from 'vitest';
import { computeNetRunRate } from '@cricket/shared';

const innings = (runs, overs, endReason = 'OVERS_COMPLETE', extra = {}) => {
  const [whole, balls = 0] = String(overs).split('.').map(Number);
  const legalBalls = whole * 6 + balls;
  return {
    status: 'COMPLETED', endReason, runs, legalBalls, ballsRemaining: 120 - legalBalls,
    ballsPerOver: 6, wicketsInHand: 0, penaltyRunsConceded: 0, ...extra,
  };
};
const match = (first, second) => ({ firstTeamId: 'A', secondTeamId: 'B', first, second });

describe('computeNetRunRate', () => {
  it('uses the full overs when a side is all out', () => {
    // A: 200/20. B: 150 all out in 15 overs, still divided by 20.
    const matches = [match(innings(200, 20), innings(150, 15, 'ALL_OUT'))];
    expect(computeNetRunRate('A', matches)).toBeCloseTo(2.5, 10);
    expect(computeNetRunRate('B', matches)).toBeCloseTo(-2.5, 10);
  });

  it('uses the overs actually faced in a successful chase, with balls as sixths', () => {
    // A: 150/20 = 7.5. B: 151 in 15.3 overs = 151 / 15.5.
    const matches = [match(innings(150, 20), innings(151, '15.3', 'TARGET_REACHED'))];
    expect(computeNetRunRate('B', matches)).toBeCloseTo(151 / 15.5 - 7.5, 10);
  });

  it('adds up runs and overs across matches instead of averaging', () => {
    const matches = [
      match(innings(200, 20), innings(100, 20)),
      match(innings(100, 20), innings(101, 10, 'TARGET_REACHED')),
    ];
    expect(computeNetRunRate('A', matches)).toBeCloseTo(300 / 40 - 201 / 30, 10);
  });

  it('counts minus totals and penalty runs given away in the chase', () => {
    const matches = [match(innings(-10, 20), innings(-40, 20, 'ALL_OUT', { penaltyRunsConceded: 5 }))];
    expect(computeNetRunRate('A', matches)).toBeCloseTo(-5 / 20 + 40 / 20, 10);
  });

  it('ignores abandoned, unfinished and other teams\' matches', () => {
    const matches = [
      match(innings(200, 20), innings(50, 5, 'ABANDONED')),
      match(innings(200, 20), { ...innings(50, 5, null), status: 'IN_PROGRESS' }),
      match(innings(200, 20), null),
    ];
    expect(computeNetRunRate('A', matches)).toBe(0);
    expect(computeNetRunRate('C', [match(innings(200, 20), innings(100, 20))])).toBe(0);
  });
});
