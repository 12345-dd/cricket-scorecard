import { describe, expect, it } from 'vitest';
import {
  computeInningsFromLog, logEntrySchema, previewRevision, resolveLog, undoLastAction, undoLastBall,
} from '@cricket/shared';
import { ball, batter, bowler, dots, four, opening, setupWith, wicket, wide } from './helpers.js';

const setup = setupWith();
const logOf = (...events) => [...opening, ...events].map((event, i) => ({ id: `e${i}`, event }));
const FIRST_BALL = opening.length;
const ballId = (n) => `e${FIRST_BALL + n - 1}`;
const replace = (id, ...replacements) => ({
  type: 'EVENTS_REPLACED', targetIds: [id].flat(), replacements,
});
const score = (log) => computeInningsFromLog(setup, log);

describe('undo', () => {
  it('steps back one action, or the whole last ball', () => {
    const log = logOf(ball(1), wicket('BOWLED'), batter('bat3'));
    expect(undoLastAction(log).targetIds).toEqual([ballId(3)]);
    expect(undoLastBall(log).targetIds).toEqual([ballId(2), ballId(3)]);
    expect(score([...log, { id: 'u', event: undoLastBall(log) }])).toMatchObject({ runs: 1, wickets: 0 });
  });

  it('repeats back to the start and then has nothing to undo', () => {
    const log = logOf(ball(1), ball(2));
    for (let i = 0; i < 5; i += 1) log.push({ id: `u${i}`, event: undoLastAction(log) });
    expect(resolveLog(log)).toEqual([]);
    expect(undoLastAction(log)).toBeNull();
    expect(undoLastBall(log)).toBeNull();
    expect(log).toHaveLength(10);
  });

  it('reopens an innings that had ended', () => {
    const chase = { ...setup, target: 4 };
    const log = logOf(four);
    expect(computeInningsFromLog(chase, log).status).toBe('COMPLETED');
    log.push({ id: 'u', event: undoLastBall(log) });
    expect(computeInningsFromLog(chase, log)).toMatchObject({ status: 'NOT_STARTED', runs: 0 });
  });
});

describe('edit', () => {
  it('changes an old ball without altering the original entries', () => {
    const log = logOf(ball(1), ball(2));
    const original = structuredClone(log);
    expect(score([...log, { id: 'fix', event: replace(ballId(1), four) }]).runs).toBe(6);
    expect(log).toEqual(original);
  });

  it('previews which later balls move to another batter', () => {
    const preview = previewRevision(setup, logOf(ball(1), four, ball()), replace(ballId(1), ball(2)));
    expect(preview.valid).toBe(true);
    expect(preview.before.batters.map((b) => b.runs)).toEqual([1, 4]);
    expect(preview.after.batters.map((b) => b.runs)).toEqual([6, 0]);
    expect(preview.movedBalls).toEqual([ballId(2), ballId(3)].map((id) => ({
      id,
      from: { strikerId: 'bat2', bowlerId: 'bowl1' },
      to: { strikerId: 'bat1', bowlerId: 'bowl1' },
    })));
  });

  it('turns a ball into a wicket together with the new batter', () => {
    const log = logOf(ball(), ball(2));
    const alone = previewRevision(setup, log, replace(ballId(1), wicket('LBW')));
    expect(alone).toMatchObject({
      valid: false, after: null, error: { code: 'BATTER_NEEDED', eventId: ballId(2) },
    });
    const both = previewRevision(setup, log, replace(ballId(1), wicket('LBW'), batter('bat3')));
    expect(both.after).toMatchObject({ runs: 2, wickets: 1, strikerId: 'bat3' });
  });

  it('turns a wicket back into a ball and removes the new batter', () => {
    const log = logOf(wicket('LBW'), batter('bat3'), ball(2));
    const { after } = previewRevision(setup, log, replace([ballId(1), ballId(2)], ball()));
    expect(after).toMatchObject({ runs: 2, wickets: 0, strikerId: 'bat1' });
  });

  it('can add a missed ball, and edit a corrected ball again', () => {
    const log = logOf(ball(1));
    log.push({ id: 'fix', event: replace(ballId(1), ball(1), ball(2)) });
    expect(score(log)).toMatchObject({ runs: 3, legalBalls: 2 });
    log.push({ id: 'fix2', event: replace('fix:1', four) });
    expect(score(log).runs).toBe(5);
  });

  it('reports an edit that breaks a later over instead of guessing', () => {
    const log = logOf(...dots(6), bowler('bowl2'), ...dots(2));
    const preview = previewRevision(setup, log, replace(ballId(1), wide()));
    expect(preview).toMatchObject({ valid: false, error: { code: 'BOWLER_NEEDED', eventId: ballId(9) } });
  });

  it('rejects changing the same event twice, or an entry logged twice', () => {
    const log = logOf(ball(1));
    const undo = undoLastBall(log);
    log.push({ id: 'u1', event: undo });
    expect(previewRevision(setup, log, undo).error.code).toBe('UNKNOWN_TARGET');
    expect(() => score([...log, log[0]])).toThrow(/twice/);
  });
});

describe('logEntrySchema', () => {
  const id = '3f0e8d5a-6c1b-4e0f-9a55-2b7a8d6e4c11';
  const valid = (event, entryId = id) => logEntrySchema.safeParse({ id: entryId, event }).success;

  it('accepts scoring events and revisions, and rejects bad ones', () => {
    expect(valid(ball(1))).toBe(true);
    expect(valid({ type: 'EVENTS_VOIDED', targetIds: ['a'] })).toBe(true);
    expect(valid(replace('a', four))).toBe(true);
    expect(valid(ball(1), 'not-a-uuid')).toBe(false);
    expect(valid({ type: 'EVENTS_VOIDED', targetIds: [] })).toBe(false);
    expect(valid(replace('a', { type: 'EVENTS_VOIDED', targetIds: ['b'] }))).toBe(false);
  });
});
