import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { io as connect } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_POINTS, RULES_PRESETS, undoLastAction } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { Match } from '../src/modules/matches/match.model.js';
import { createLive } from '../src/modules/scoring/live.js';
import { MatchEvent } from '../src/modules/scoring/match-event.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const tokens = createTokens(env.JWT_SECRET);
const getDatabaseState = () => 'connected';
const live = createLive({ tokens, getDatabaseState });
const server = createServer(createApp({ env, getDatabaseState, publish: live.publish }));
live.attach(server);
beforeAll(() => new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); }));
afterAll(() => live.close());

let count = 0;
async function person(name) {
  const user = await User.create({ name, email: `s${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  const call = (method) => (path, body) =>
    request(server)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
  return { id: user.id, token, get: call('get'), post: call('post'), put: call('put'), del: call('delete') };
}

const squad = Array.from({ length: 3 }, (_, i) => `Player ${i + 1}`);
const rules = { ...RULES_PRESETS.ICC_T20, oversPerInnings: 1, playersPerSide: 3, maxOversPerBowler: 1 };
let organizer, scorer, stranger, id, matchId, path, home, away, toss;

beforeEach(async () => {
  [organizer, scorer, stranger] = await Promise.all(['Olive', 'Sana', 'Sam'].map(person));
  const details = { name: 'Cup', venue: 'Turf 9', startsOn: '2027-01-10', rules, points: DEFAULT_POINTS };
  id = (await organizer.post('/tournaments', details)).body.tournament.id;
  for (const name of ['Panthers', 'Kings']) {
    await organizer.post(`/tournaments/${id}/teams`, { name, shortName: name.slice(0, 3), players: squad });
  }
  await organizer.post(`/tournaments/${id}/matches`, { startsOn: null, startsAt: '18:00', minutesApart: 60, matchesPerDay: 2 });
  matchId = (await organizer.get(`/tournaments/${id}/matches`)).body.matches[0].id;
  path = `/tournaments/${id}/matches/${matchId}`;
  const { scoring } = (await organizer.get(`/tournaments/${id}`)).body;
  await scorer.post(`/scorer-invites/${scoring.token}`);
  await organizer.put(path, { playsOn: null, startsAt: null, scorerId: scorer.id });
  const { squads } = (await organizer.get(path)).body.match;
  [home, away] = [squads.home, squads.away].map((players) => players.map((player) => player.id));
  toss = { winner: 'home', decision: 'BAT', home, away };
  await organizer.put(`${path}/toss`, toss);
});

const ball = (runs = 0, extra = {}) => ({ type: 'DELIVERY', runs, ...extra });
const four = ball(4, { boundary: true });
const six = ball(6, { boundary: true });
const dots = (number) => Array.from({ length: number }, () => ball());
const batter = (playerId) => ({ type: 'BATTER_IN', playerId });
const bowler = (playerId) => ({ type: 'BOWLER_CHANGED', playerId });
const entriesFrom = (seq, innings, events) =>
  events.map((event, i) => ({ id: randomUUID(), seq: seq + i, innings, event }));
const post = (entries, who = scorer) => who.post(`${path}/events`, { entries });
const scoring = async (who = scorer) => (await who.get(`${path}/events`)).body;
const add = async (innings, ...events) => post(entriesFrom((await scoring()).lastSeq + 1, innings, events));
const open = () => add(1, batter(home[0]), batter(home[1]), bowler(away[0]));
const openChase = () => add(2, batter(away[0]), batter(away[1]), bowler(home[0]));

describe('scoring', () => {
  it('plays a whole match, from the first ball to the result', async () => {
    expect((await open()).body).toMatchObject({ status: 'LIVE', lastSeq: 3 });
    await add(1, four, ...dots(5));
    const chase = await openChase();
    expect(chase.body.score).toMatchObject([
      { side: 'home', runs: 4, wickets: 0, oversText: '1.0' }, { side: 'away', runs: 0 },
    ]);
    expect((await add(2, six)).body).toMatchObject({ status: 'COMPLETED', result: { type: 'WIN', winner: 'away' } });
    const [match] = (await organizer.get(`/tournaments/${id}/matches`)).body.matches;
    expect(match).toMatchObject({ status: 'COMPLETED', result: { winner: 'away' }, score: [{ runs: 4 }, { runs: 6 }] });
    const mine = (await scorer.get('/my-matches')).body;
    expect([mine.upcoming, mine.results]).toMatchObject([[], [{ id: matchId, canScore: true, tournament: { id, name: 'Cup' } }]]);
    expect((await scorer.get('/tournaments/mine')).body.tournaments[0]).toMatchObject({ teamCount: 2, matchCount: 1, playedCount: 1 });
    expect((await add(2, ball())).body.error.code).toBe('INNINGS_OVER');
  });

  it('undoes and edits without removing anything from the log', async () => {
    await open();
    await add(1, four, ball(1));
    const { log } = await scoring();
    const edit = { type: 'EVENTS_REPLACED', targetIds: [log[3].id], replacements: [six] };
    expect((await add(1, edit)).body.score[0].runs).toBe(7);
    expect((await add(1, undoLastAction((await scoring()).log))).body.score[0].runs).toBe(6);
    const after = await scoring();
    expect(after.log).toHaveLength(7);
    expect(after.log.slice(0, 5)).toEqual(log);
  });

  it('reopens a finished match when the last ball is undone', async () => {
    await open();
    await add(1, ...dots(6));
    await openChase();
    await add(2, ball(1));
    expect((await scoring()).status).toBe('COMPLETED');
    expect((await add(2, undoLastAction((await scoring()).log))).body).toMatchObject({ status: 'LIVE', result: null });
  });

  it('counts a ball once however often it is sent', async () => {
    await open();
    const entries = entriesFrom(4, 1, [four]);
    const replies = await Promise.all([1, 2, 3, 4].map(() => post(entries)));
    expect(replies.map((res) => [res.status, res.body.score[0].runs])).toEqual(Array(4).fill([200, 4]));
    // Part of a batch arrived before: only the rest is added.
    const more = [...entries, ...entriesFrom(5, 1, [ball(1)])];
    expect((await post(more)).body).toMatchObject({ lastSeq: 5, score: [{ runs: 5 }] });
    expect(await MatchEvent.countDocuments({ matchId })).toBe(5);
  });

  it('accepts one of two devices scoring the same ball', async () => {
    await open();
    const replies = await Promise.all([
      post(entriesFrom(4, 1, [ball(1), ball(1)])), post(entriesFrom(4, 1, [six, six]), organizer),
    ]);
    expect(replies.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(replies.find((res) => res.status === 409).body.error.code).toBe('LOG_CHANGED');
    const { log, score } = await scoring();
    expect(log.map((entry) => entry.seq)).toEqual([1, 2, 3, 4, 5]);
    expect([2, 12]).toContain(score[0].runs);
  });

  it('saves nothing when one entry breaks the rules, and says which', async () => {
    await open();
    const entries = entriesFrom(4, 1, [ball(1), ball(0, { wicket: { kind: 'BOWLED' } }), ball(1)]);
    const res = await post(entries);
    expect([res.status, res.body.error]).toMatchObject([422, { code: 'BATTER_NEEDED', fields: { entryId: entries[2].id } }]);
    expect((await scoring()).lastSeq).toBe(3);
  });

  it('settles a tie with a super over', async () => {
    await open();
    await add(1, four, ...dots(5));
    await openChase();
    expect((await add(2, four, ...dots(5))).body).toMatchObject({ status: 'COMPLETED', result: { type: 'TIE' } });
    expect((await add(3, batter(away[0]), batter(away[1]), bowler(home[0]))).body).toMatchObject({ status: 'LIVE', result: null });
    await add(3, six, ...dots(5));
    const { body } = await add(4, batter(home[0]), batter(home[1]), bowler(away[0]), ...dots(6));
    expect(body).toMatchObject({ status: 'COMPLETED', result: { type: 'WIN', winner: 'away', superOver: 1 } });
    const { match } = (await scorer.get(path)).body;
    expect(match.score.map(({ side, superOver, runs }) => [side, superOver, runs])).toEqual([['home', undefined, 4], ['away', undefined, 4], ['away', 1, 6], ['home', 1, 0]]);
  });

  it('refuses gaps, unknown players and malformed entries', async () => {
    expect((await post(entriesFrom(2, 1, [batter(home[0])]))).body.error.code).toBe('LOG_CHANGED');
    expect((await post(entriesFrom(1, 1, [batter(away[0])]))).body.error.code).toBe('NOT_IN_LINEUP');
    expect((await post(entriesFrom(1, 2, [batter(away[0])]))).body.error.code).toBe('SECOND_INNINGS_STARTED');
    expect((await post(entriesFrom(1, 3, [batter(home[0])]))).body.error.code).toBe('SUPER_OVER_STARTED');
    expect((await post(entriesFrom(1, 13, [batter(home[0])]))).status).toBe(400);
    expect((await post(entriesFrom(1, 1, [ball(99)]))).status).toBe(400);
    expect((await post([])).status).toBe(400);
    expect((await scoring()).status).toBe('TOSS');
  });

  it('is for the scorer and organizer, and read by members only', async () => {
    expect((await post(entriesFrom(1, 1, [batter(home[0])]), stranger)).status).toBe(403);
    expect((await stranger.get(`${path}/events`)).status).toBe(403);
    expect((await organizer.get(`/tournaments/${id}/matches/nonsense/events`)).status).toBe(404);
    expect((await post(entriesFrom(1, 1, [batter(home[0])]), organizer)).status).toBe(200);
  });

  it('catches up a summary that was missed', async () => {
    await open();
    await add(1, four);
    await Match.updateOne({ _id: matchId }, { lastSeq: 3, score: [], status: 'LIVE' });
    await scoring();
    expect(await Match.findById(matchId).lean()).toMatchObject({ lastSeq: 4, score: [{ runs: 4 }] });
  });
});

describe('the toss', () => {
  it('is needed first, and is locked while there is anything to undo', async () => {
    await organizer.del(`${path}/toss`);
    expect((await post(entriesFrom(1, 1, [batter(home[0])]))).body.error.code).toBe('TOSS_NEEDED');
    await organizer.put(`${path}/toss`, toss);
    await add(1, batter(home[0]));
    expect((await organizer.put(`${path}/toss`, toss)).status).toBe(409);
    expect((await add(1, undoLastAction((await scoring()).log))).body.status).toBe('TOSS');
    expect((await organizer.put(`${path}/toss`, { ...toss, decision: 'BOWL' })).status).toBe(204);
    expect((await add(1, batter(away[0]))).body).toMatchObject({ status: 'LIVE', score: [{ side: 'away' }] });
  });

  it('never ends up with one side’s toss and the other side’s batters', async () => {
    const [changed, scored] = await Promise.all([
      organizer.put(`${path}/toss`, { ...toss, decision: 'BOWL' }), post(entriesFrom(1, 1, [batter(home[0])])),
    ]);
    expect([changed.status, scored.status]).toSatisfy(([a, b]) => (a === 204 && b === 422) || (a === 409 && b === 200));
    expect((await scoring()).score[0].side).toBe(changed.status === 204 ? 'away' : 'home');
  });

  it('takes the log with it when the match is deleted', async () => {
    await add(1, batter(home[0]));
    await add(1, undoLastAction((await scoring()).log));
    await organizer.del(`${path}/toss`);
    await organizer.del(`/tournaments/${id}/matches`);
    expect(await MatchEvent.countDocuments({ matchId })).toBe(0);
  });
});

describe('the public match page', () => {
  const visit = (which = matchId) => request(server).get(`/api/live/${which}`);

  it('shows the match and its log to anyone, without personal details', async () => {
    await open();
    await add(1, four);
    const { status, body, text } = await visit();
    expect(status).toBe(200);
    expect(body.log).toEqual((await scoring()).log);
    expect(body.match).toMatchObject({
      id: matchId, status: 'LIVE', lastSeq: 4, score: [{ runs: 4 }], tournament: { name: 'Cup', venue: 'Turf 9' }, toss: { winner: 'home' },
    });
    expect(body.match.sides.home.map((player) => player.id)).toEqual(home);
    for (const secret of ['Sana', 'Olive', '@example.com', scorer.id, organizer.id, id, 'canScore', 'oken']) expect(text).not.toContain(secret);
  });

  it('shows no players before the toss', async () => {
    await organizer.del(`${path}/toss`);
    const { body, text } = await visit();
    expect(body).toMatchObject({ log: [], match: { status: 'SCHEDULED', toss: null, score: [], result: null, rules: { oversPerInnings: 1 } } });
    expect(text).not.toContain('Player 1');
  });

  it('says so when there is no such match', async () => {
    for (const wrong of ['nonsense', id]) expect((await visit(wrong)).body.error.code).toBe('NOT_FOUND');
  });
});

describe('live updates', () => {
  const sockets = [];
  const socketFor = (token) => {
    const socket = connect(`http://127.0.0.1:${server.address().port}`, { auth: { token }, reconnection: false, forceNew: true });
    sockets.push(socket);
    return socket;
  };
  const next = (socket, name) => new Promise((resolve) => { socket.once(name, resolve); });
  const watch = (socket, details = { tournamentId: id, matchId }) => socket.timeout(5000).emitWithAck('match:watch', details);
  afterAll(() => sockets.forEach((socket) => socket.close()));

  it('send each new entry to people watching the match', async () => {
    const socket = socketFor(organizer.token);
    expect(await watch(socket)).toEqual({ ok: true });
    const update = next(socket, 'match:entries');
    const entries = entriesFrom(1, 1, [batter(home[0])]);
    await post(entries);
    expect(await update).toMatchObject({ matchId, status: 'LIVE', lastSeq: 1, entries });
    const changed = next(socket, 'match:changed');
    await organizer.put(path, { playsOn: '2027-02-01', startsAt: null, scorerId: scorer.id });
    expect(await changed).toEqual({ matchId });
  });

  it('stop after leaving', async () => {
    const socket = socketFor(organizer.token);
    await watch(socket);
    let updates = 0;
    socket.on('match:entries', () => { updates += 1; });
    socket.emit('match:leave', matchId);
    // Answered in order, so the server has handled the leave.
    await watch(socket, { tournamentId: id, matchId: 'nonsense' });
    await add(1, batter(home[0]));
    await watch(socket, { tournamentId: id, matchId: 'nonsense' });
    expect(updates).toBe(0);
  });

  it('reach anyone with the public link, without an account', async () => {
    const socket = socketFor(undefined);
    expect(await watch(socket)).toEqual({ ok: false, code: 'NOT_SIGNED_IN' });
    const watchPublic = (details) => socket.timeout(5000).emitWithAck('live:watch', details);
    expect(await watchPublic(null)).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(await watchPublic({ matchId: { $ne: null } })).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(await watchPublic({ matchId: id })).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(await watchPublic({ matchId })).toEqual({ ok: true });
    const update = next(socket, 'match:entries');
    await open();
    expect(await update).toMatchObject({ matchId, lastSeq: 3 });
    // The people scoring are never named.
    expect(JSON.stringify(await update)).not.toContain(scorer.id);
  });

  it('are refused to strangers and to old tokens', async () => {
    expect((await next(socketFor('nonsense'), 'connect_error')).message).toBe('NOT_SIGNED_IN');
    const socket = socketFor(stranger.token);
    expect(await watch(socket)).toEqual({ ok: false, code: 'FORBIDDEN' });
    expect(await watch(socket, null)).toEqual({ ok: false, code: 'FORBIDDEN' });
    expect(await watch(socketFor(organizer.token), { tournamentId: id, matchId: 'x' })).toEqual({ ok: false, code: 'NOT_FOUND' });
  });
});
