import { describe, expect, it, vi } from 'vitest';
import { computeMatch, previewRevision, RULES_PRESETS } from '@cricket/shared';
import { ballLabel, isKeyAllowed, makeBall, PLAIN, RUN_KEYS, toggleKind, toggleRunsFrom, withWall } from '../src/features/scoring/ball.js';
import { createScoringSession, replaceBall } from '../src/features/scoring/session.js';

const rules = { ...RULES_PRESETS.ICC_T20, oversPerInnings: 2, playersPerSide: 3 };
const setup = { rules, toss: { winner: 'home', decision: 'BAT' }, sides: { home: ['h1', 'h2', 'h3'], away: ['a1', 'a2', 'a3'] } };
const open = [{ type: 'BATTER_IN', playerId: 'h1' }, { type: 'BATTER_IN', playerId: 'h2' }, { type: 'BOWLER_CHANGED', playerId: 'a1' }];
const ball = (runs = 0, wicket = null) => makeBall(PLAIN, { runs, wicket }, rules);
const wide = { ...PLAIN, kind: 'WIDE' };
const noBall = { ...PLAIN, kind: 'NO_BALL' };

describe('the run pad', () => {
  it('combines only what can happen together', () => {
    expect(toggleKind(toggleRunsFrom(PLAIN, 'BYE'), 'NO_BALL')).toMatchObject({ kind: 'NO_BALL', runsFrom: 'BYE' });
    expect(toggleKind(toggleRunsFrom(PLAIN, 'BYE'), 'WIDE')).toEqual(wide);
    expect(toggleRunsFrom(wide, 'LEG_BYE')).toMatchObject({ kind: 'LEGAL', runsFrom: 'LEG_BYE' });
    expect(withWall(toggleRunsFrom(noBall, 'BYE'), 'net')).toEqual({ kind: 'NO_BALL', runsFrom: 'BAT', wallZoneId: 'net' });
    expect(toggleKind(wide, 'WIDE')).toEqual(PLAIN);
  });

  it('turns off keys that cannot count', () => {
    const on = (mode, lastManStanding = false) => RUN_KEYS.filter((key) => isKeyAllowed(key, mode, { lastManStanding })).map(({ label }) => label);
    expect(on(PLAIN)).toHaveLength(8);
    expect(on(PLAIN, true)).toEqual(['0', '2', '4', '6', 'Ran 4']);
    expect(on(wide)).not.toContain('6');
    expect(on(withWall(PLAIN, 'net'))).toEqual(['0', '1', '2', '3', '5', 'Ran 4']);
  });

  it('stops counting when the target is reached', () => {
    const chase = (mode, key, runsNeeded) => makeBall(mode, key, rules, { runsNeeded, lastManStanding: false });
    expect(chase(PLAIN, { runs: 3 }, 1).runs).toBe(1);
    expect(chase(PLAIN, { runs: 2 }, 5).runs).toBe(2);
    expect(chase(PLAIN, { runs: 4, boundary: true }, 1)).toMatchObject({ runs: 4, boundary: true });
    expect(chase(wide, { runs: 4, boundary: true }, 1)).toMatchObject({ runs: 0, boundary: false });
    expect(chase(noBall, { runs: 3 }, 3).runs).toBe(2);
    const runOut = { kind: 'RUN_OUT', playerOutId: 'h1', end: 'STRIKER' };
    expect(chase(PLAIN, { runs: 1, wicket: runOut }, 1).wicket).toBeNull();
    expect(chase(PLAIN, { runs: 1, wicket: runOut }, 2).wicket).toEqual(runOut);
  });

  it('labels balls', () => {
    const label = (change) => ballLabel({ kind: 'LEGAL', runs: 0, runsFrom: 'BAT', total: 0, wicket: null, ...change });
    expect(label({})).toBe('0');
    expect(label({ runs: 2, total: 2, runsFrom: 'LEG_BYE' })).toBe('2lb');
    expect(label({ kind: 'WIDE', total: 1 })).toBe('wd');
    expect(label({ kind: 'NO_BALL', runs: 4, total: 5 })).toBe('5nb');
    expect(label({ wicket: 'LBW' })).toBe('W');
  });
});

function sessionWith(send, saved = []) {
  const session = createScoringSession({ setup, send, fetchLog: async () => ({ log: structuredClone(saved) }), firstWaitMs: 5 });
  session.start();
  return session;
}
const ready = (session) => vi.waitFor(() => expect(session.getState().log).not.toBeNull());
const settled = (session) => vi.waitFor(() => expect(session.getState()).toMatchObject({ unsaved: 0, offline: false }));
const score = (session) => computeMatch(setup, session.getState().log).innings[0].runs;
const failure = (status, message = 'No') => Object.assign(new Error(message), { status });

describe('the scoring session', () => {
  it('shows a ball at once, and sends everything in order', async () => {
    const sent = [];
    const session = sessionWith(async (entries) => { sent.push(...entries); });
    await ready(session);
    session.add(1, ...open);
    session.add(1, ball(2));
    session.add(1, ball(4));
    expect(score(session)).toBe(6);
    await settled(session);
    expect(sent.map(({ seq }) => seq)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps balls through a lost connection and sends the same ones again', async () => {
    let online = false;
    const tries = [];
    const session = sessionWith(async (entries) => {
      tries.push(entries.map(({ id }) => id));
      if (!online) throw failure(tries.length === 1 ? 0 : 503);
    });
    await ready(session);
    session.add(1, ...open);
    await vi.waitFor(() => expect(session.getState().offline).toBe(true));
    session.add(1, ball(1));
    expect(score(session)).toBe(1);
    online = true;
    await settled(session);
    expect(tries.at(-1).slice(0, 3)).toEqual(tries[0]);
  });

  it('is kept on the device with every ball, and carries on from there', async () => {
    let kept = null;
    const offline = createScoringSession({ setup, send: async () => { throw failure(0); }, fetchLog: async () => ({ log: [] }), save: (change) => { kept = structuredClone(change); }, firstWaitMs: 5 });
    offline.start();
    await ready(offline);
    offline.add(1, ...open, ball(4));
    offline.stop();
    expect(kept).toMatchObject({ unsent: 4 });

    const sent = [];
    const fetchLog = vi.fn(async () => { throw failure(0); });
    const reopened = createScoringSession({ setup, saved: kept, send: async (entries) => { sent.push(...entries); }, fetchLog });
    reopened.start();
    expect(score(reopened)).toBe(4);
    await settled(reopened);
    expect(sent).toEqual(kept.log);
    expect(fetchLog).not.toHaveBeenCalled();
  });

  it('sends a long spell offline in batches the server accepts', async () => {
    const sizes = [];
    const session = sessionWith(async (entries) => { sizes.push(entries.length); });
    await ready(session);
    const extras = Array.from({ length: 120 }, () => makeBall(wide, {}, rules));
    session.add(1, ...open, ...extras);
    await settled(session);
    expect(sizes).toEqual([50, 50, 23]);
  });

  it('never drops balls the server refuses', async () => {
    const saved = open.map((event, i) => ({ id: `s${i}`, seq: i + 1, innings: 1, event }));
    const session = sessionWith(async () => { throw failure(403, 'Not your match'); }, saved);
    await ready(session);
    session.add(1, ball(6));
    await vi.waitFor(() => expect(session.getState().problem).toMatchObject({ message: 'Not your match', theirs: null }));
    expect(session.getState().unsaved).toBe(1);
    expect(score(session)).toBe(6);
    expect(session.add(1, ball(1))).toBe(false);
  });

  it('can replace what another device scored with its own', async () => {
    const start = open.map((event, i) => ({ id: `s${i}`, seq: i + 1, innings: 1, event }));
    const server = [...start];
    const session = createScoringSession({
      setup, saved: { log: start, unsent: 0 }, fetchLog: async () => ({ log: [...server] }),
      send: async (entries) => {
        if (entries[0].seq !== server.length + 1) throw Object.assign(failure(409), { code: 'LOG_CHANGED' });
        server.push(...entries);
      },
    });
    session.start();
    await vi.waitFor(() => expect(session.getState().log).toEqual(start));
    server.push({ id: 'x', seq: 4, innings: 1, event: ball(1) });
    session.add(1, ball(6));
    await vi.waitFor(() => expect(session.getState().problem?.theirs).toHaveLength(4));
    expect(session.keepMine()).toBe(true);
    await settled(session);
    expect(server.map(({ seq }) => seq)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(computeMatch(setup, server).innings[0]).toMatchObject({ runs: 6, legalBalls: 1 });
  });

  it('refuses what the rules do not allow, without sending it', async () => {
    const send = vi.fn(async () => {});
    const session = sessionWith(send);
    await ready(session);
    expect(session.add(1, ball(1))).toBe(false);
    expect(session.getState().error).toMatch(/batter/);
    expect(send).not.toHaveBeenCalled();
  });

  it('undoes one step at a time, until nothing is left', async () => {
    const session = sessionWith(async () => {});
    await ready(session);
    session.add(1, ...open, ball(4));
    session.undo();
    expect(score(session)).toBe(0);
    for (let i = 0; i < 3; i += 1) session.undo();
    expect([session.canUndo(), session.undo()]).toEqual([false, false]);
  });
});

describe('correcting a ball', () => {
  it('removes the batter who came in when it was not a wicket after all', () => {
    const events = [...open, ball(0, { kind: 'BOWLED' }), { type: 'BATTER_IN', playerId: 'h3' }, ball(2)];
    const log = events.map((event, i) => ({ id: `e${i}`, event }));
    const innings = { rules, battingLineup: setup.sides.home, bowlingLineup: setup.sides.away };
    const { valid, after } = previewRevision(innings, log, replaceBall(log, 'e3', ball(0)));
    expect(valid).toBe(true);
    expect(after).toMatchObject({ wickets: 0, runs: 2, strikerId: 'h1' });
  });
});
