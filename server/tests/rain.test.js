import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_POINTS, RULES_PRESETS } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { Match } from '../src/modules/matches/match.model.js';
import { Player } from '../src/modules/teams/player.model.js';
import { Team } from '../src/modules/teams/team.model.js';
import { Membership } from '../src/modules/tournaments/membership.model.js';
import { Tournament } from '../src/modules/tournaments/tournament.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const tokens = createTokens(env.JWT_SECRET);
const publish = vi.fn();
const app = createApp({ env, getDatabaseState: () => 'connected', publish });
const rules = { ...RULES_PRESETS.ICC_T20, oversPerInnings: 2, playersPerSide: 3, maxOversPerBowler: 1 };

let count = 0;
async function person() {
  const user = await User.create({ name: 'Olive', email: `r${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  return (method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
}

async function makeTournament(call, format) {
  const details = { name: 'Cup', venue: '', startsOn: null, rules, points: DEFAULT_POINTS, ...(format && { format }) };
  const { id } = (await call('post', '/tournaments', details)).body.tournament;
  for (const name of ['Panthers', 'Kings']) {
    await call('post', `/tournaments/${id}/teams`, { name, shortName: name.slice(0, 3), players: ['Asha', 'Bela', 'Chitra'] });
  }
  await call('post', `/tournaments/${id}/matches`, { startsOn: null, startsAt: '18:00', minutesApart: 60, matchesPerDay: 3 });
  const [match] = (await call('get', `/tournaments/${id}/matches`)).body.matches;
  return { id, base: `/tournaments/${id}`, match, path: `/tournaments/${id}/matches/${match.id}` };
}

async function toss(call, path) {
  const { squads } = (await call('get', path)).body.match;
  const [home, away] = [squads.home, squads.away].map((squad) => squad.map((player) => player.id));
  expect((await call('put', `${path}/toss`, { winner: 'home', decision: 'BAT', home, away })).status).toBe(204);
  return { home, away };
}

const send = (call, path, events, from = 0) =>
  call('post', `${path}/events`, { entries: events.map(([innings, event], index) => ({ id: randomUUID(), seq: from + index + 1, innings, event })) });

let call, cup;
beforeEach(async () => {
  publish.mockClear();
  call = await person();
  cup = await makeTournament(call);
});

describe('deleting a tournament', () => {
  it('removes everything in it, and nothing else', async () => {
    const other = await makeTournament(call);
    expect((await call('get', cup.base)).body.canDelete).toBe(true);
    expect((await call('delete', cup.base)).status).toBe(204);

    const { id } = cup;
    expect(await Promise.all([Tournament.exists({ _id: id }), Match.exists({ tournamentId: id }), Team.exists({ tournamentId: id }), Membership.exists({ tournamentId: id })])).toEqual([null, null, null, null]);
    expect(await Player.countDocuments()).toBe(6);
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({}), 'match:changed');
    expect((await call('get', cup.base)).status).toBe(403);
    expect((await call('get', '/tournaments/mine')).body.tournaments.map((one) => one.id)).toEqual([other.id]);
    expect((await call('get', `${other.base}/standings`)).body.rows).toHaveLength(2);
  });

  it('is refused once a toss is done, and possible again when it is cleared', async () => {
    await toss(call, cup.path);
    expect((await call('get', cup.base)).body.canDelete).toBe(false);
    const refused = await call('delete', cup.base);
    expect([refused.status, refused.body.error.code]).toEqual([409, 'TOURNAMENT_STARTED']);
    expect(await Team.countDocuments({ tournamentId: cup.id })).toBe(2);
    await call('delete', `${cup.path}/toss`);
    expect((await call('delete', cup.base)).status).toBe(204);
  });

  it('is only for the organizer', async () => {
    const stranger = await person();
    expect((await stranger('delete', cup.base)).status).toBe(403);
    expect((await call('get', cup.base)).status).toBe(200);
  });
});

describe('abandoning a match before the first ball', () => {
  it('shares the points, shows everywhere, and can be taken back', async () => {
    expect((await call('put', `${cup.path}/abandoned`)).status).toBe(204);
    expect((await call('get', cup.path)).body.match).toMatchObject({ status: 'COMPLETED', isAbandoned: true, toss: null, result: { type: 'NO_RESULT' }, score: [] });
    const { rows, playedCount } = (await call('get', `${cup.base}/standings`)).body;
    expect(playedCount).toBe(1);
    expect(rows.map(({ played, noResult, points, netRunRate, form }) => ({ played, noResult, points, netRunRate, form }))).toEqual(Array(2).fill({ played: 1, noResult: 1, points: 1, netRunRate: 0, form: ['N'] }));
    expect((await call('get', `${cup.base}/stats`)).body).toEqual({ matchCount: 0, players: [] });
    expect((await request(app).get(`/api/live/${cup.match.id}`)).body.match).toMatchObject({ status: 'COMPLETED', result: { type: 'NO_RESULT' } });
    expect((await call('delete', cup.base)).status).toBe(409);

    expect((await call('delete', `${cup.path}/abandoned`)).status).toBe(204);
    expect((await call('get', cup.path)).body.match).toMatchObject({ status: 'SCHEDULED', isAbandoned: false, result: null });
    expect((await call('get', `${cup.base}/standings`)).body.playedCount).toBe(0);
  });

  it('keeps the toss, and refuses scoring until it is taken back', async () => {
    const { home } = await toss(call, cup.path);
    await call('put', `${cup.path}/abandoned`);
    const first = [[1, { type: 'BATTER_IN', playerId: home[0] }]];
    const refused = await send(call, cup.path, first);
    expect([refused.status, refused.body.error.code]).toEqual([409, 'MATCH_ABANDONED']);
    expect((await call('get', `${cup.path}/events`)).body).toMatchObject({ status: 'COMPLETED', result: { type: 'NO_RESULT' }, log: [] });
    await call('delete', `${cup.path}/abandoned`);
    expect((await call('get', cup.path)).body.match).toMatchObject({ status: 'TOSS', toss: { winner: 'home' } });
    expect((await send(call, cup.path, first)).status).toBe(200);
    expect((await call('put', `${cup.path}/abandoned`)).body.error.code).toBe('MATCH_STARTED');
  });

  it('is only for the scorer and the organizer', async () => {
    const stranger = await person();
    expect((await stranger('put', `${cup.path}/abandoned`)).status).toBe(403);
    expect((await stranger('delete', `${cup.path}/abandoned`)).status).toBe(403);
  });

  it('sends the team drawn first through in a knockout', async () => {
    const knockout = await makeTournament(call, { type: 'KNOCKOUT', teams: 2, meetings: 1, leagueMatches: null, playoffs: 'FINAL' });
    await call('put', `${knockout.path}/abandoned`);
    expect((await call('get', `${knockout.base}/standings`)).body.champion).not.toBeNull();
    await call('delete', `${knockout.path}/abandoned`);
    expect((await call('get', `${knockout.base}/standings`)).body.champion).toBeNull();
  });
});

it('saves a rain-revised chase, with the result and points it leads to', async () => {
  const { home, away } = await toss(call, cup.path);
  const bat = (playerId) => ({ type: 'BATTER_IN', playerId });
  const bowl = (playerId) => ({ type: 'BOWLER_CHANGED', playerId });
  const ball = (runs = 0) => ({ type: 'DELIVERY', runs, boundary: runs === 6 });
  const over = (player, runs) => [bowl(player), ball(runs), ...Array(5).fill(ball())];
  const res = await send(call, cup.path, [
    ...[bat(home[0]), bat(home[1]), ...over(away[0], 6), ...over(away[1], 6)].map((event) => [1, event]),
    ...[{ type: 'OVERS_REVISED', overs: 1 }, bat(away[0]), bat(away[1]), ...over(home[0], 6)].map((event) => [2, event]),
  ]);
  // 12 with 7.2% of the resources, so 6 would tie it with 3.6%.
  expect(res.body.result).toEqual({ type: 'TIE', winner: null, margin: null, method: 'DLS' });
  const bad = await send(call, cup.path, [[2, { type: 'OVERS_REVISED', overs: 9 }]], 100);
  expect(bad.status).toBe(409);
});
