import { describe, expect, it } from 'vitest';
import { computeInnings } from '@cricket/shared';
import {
  ball, batter, bowler, dots, noBall, opening, retire, runOut, setupWith, wicket, wide,
} from './helpers.js';

const play = (events, options) => computeInnings(setupWith(options), [...opening, ...events]);

describe('dismissals', () => {
  it.each(['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'])('credits %s to the bowler', (kind) => {
    const s = play([wicket(kind)]);
    expect(s).toMatchObject({ wickets: 1, strikerId: null, nonStrikerId: 'bat2', needsBatter: true });
    expect(s.bowlers[0].wickets).toBe(1);
    expect(s.batters[0]).toMatchObject({ status: 'OUT', balls: 1 });
    expect(s.batters[0].dismissal).toMatchObject({ kind, bowlerId: 'bowl1' });
  });

  it('does not credit a run out to the bowler', () => {
    const s = play([runOut('bat1', 'STRIKER')]);
    expect(s.bowlers[0].wickets).toBe(0);
    expect(s.batters[0].dismissal.bowlerId).toBeNull();
  });

  it('puts the new batter on strike after a catch', () => {
    expect(play([wicket('CAUGHT'), batter('bat3')]).strikerId).toBe('bat3');
  });

  it('puts the new batter at the other end after a last-ball wicket', () => {
    const s = play([...dots(5), wicket('BOWLED'), batter('bat3')]);
    expect(s).toMatchObject({ strikerId: 'bat2', nonStrikerId: 'bat3' });
  });

  it.each([
    ['bat1', 'STRIKER', 'bat3', 'bat2'],
    ['bat1', 'BOWLER', 'bat2', 'bat3'],
    ['bat2', 'STRIKER', 'bat3', 'bat1'],
    ['bat2', 'BOWLER', 'bat1', 'bat3'],
  ])('run out: %s at the %s end leaves %s on strike', (out, end, striker, nonStriker) => {
    const s = play([runOut(out, end, 1), batter('bat3')]);
    expect(s).toMatchObject({ runs: 1, strikerId: striker, nonStrikerId: nonStriker });
  });

  it('records the fall of wickets', () => {
    const s = play([ball(2), wicket('BOWLED')]);
    expect(s.fallOfWickets).toEqual([
      { wicket: 1, playerId: 'bat1', runs: 2, legalBalls: 2, oversText: '0.2' },
    ]);
  });
});

describe('illegal dismissals', () => {
  const off = (delivery, kind) => ({ ...delivery, wicket: { kind } });

  it.each(['BOWLED', 'CAUGHT', 'LBW'])('rejects %s off a wide', (kind) => {
    expect(() => play([off(wide(), kind)])).toThrow(/off a wide/);
  });

  it('allows a stumping off a wide', () => {
    expect(play([off(wide(), 'STUMPED')])).toMatchObject({ runs: 1, wickets: 1, legalBalls: 0 });
  });

  it.each(['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'])(
    'rejects %s off a no-ball and off a free hit',
    (kind) => {
      expect(() => play([off(noBall(), kind)])).toThrow(/no-ball or free hit/);
      expect(() => play([noBall(), wicket(kind)])).toThrow(/no-ball or free hit/);
    },
  );

  it('allows a run out on a free hit', () => {
    expect(play([noBall(), runOut('bat2', 'BOWLER')]).wickets).toBe(1);
  });

  it('allows a stumping off a wide on a free hit', () => {
    expect(play([noBall(), off(wide(), 'STUMPED')]).wickets).toBe(1);
  });

  it('rejects runs with a dismissal that ends the ball', () => {
    expect(() => play([ball(1, { wicket: { kind: 'CAUGHT' } })])).toThrow(/No runs/);
  });

  it('rejects a run out of someone who is not batting', () => {
    expect(() => play([runOut('bat9', 'STRIKER')])).toThrow(/not batting/);
  });
});

describe('batters coming and going', () => {
  it('needs a new batter before the next ball', () => {
    expect(() => play([wicket('BOWLED'), ball()])).toThrow(/next batter/);
  });

  it('rejects a batter who is out, already in, or not in the lineup', () => {
    expect(() => play([wicket('BOWLED'), batter('bat1')])).toThrow(/already in or out/);
    expect(() => play([wicket('BOWLED'), batter('bat2')])).toThrow(/already in or out/);
    expect(() => play([wicket('BOWLED'), batter('bowl1')])).toThrow(/not in the lineup/);
    expect(() => play([batter('bat3')])).toThrow(/already in/);
  });

  it('lets a retired hurt batter resume the same innings', () => {
    const s = play([
      ball(2), retire('bat1', false), batter('bat3'), wicket('BOWLED'), batter('bat1'), ball(4),
    ]);
    expect(s.wickets).toBe(1);
    expect(s.batters).toHaveLength(3);
    expect(s.batters[0]).toMatchObject({ runs: 6, balls: 2, status: 'BATTING' });
  });

  it('counts retired out as a wicket but not to the bowler', () => {
    const s = play([ball(), retire('bat1', true)]);
    expect(s.wickets).toBe(1);
    expect(s.bowlers[0].wickets).toBe(0);
    expect(() => play([retire('bat1', true), batter('bat1')])).toThrow(/already in or out/);
  });

  it('rejects a bowler from the batting side', () => {
    expect(() => play([bowler('bat5')])).toThrow(/not in the lineup/);
  });
});
