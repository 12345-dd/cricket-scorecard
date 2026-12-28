import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_POINTS, RULES_PRESETS } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { Match } from '../src/modules/matches/match.model.js';
import { Tournament } from '../src/modules/tournaments/tournament.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const app = createApp({ env, getDatabaseState: () => 'connected' });
const tokens = createTokens(env.JWT_SECRET);
const details = {
  name: 'Sunday Box League', venue: 'Turf 9', startsOn: '2027-01-10',
  rules: RULES_PRESETS.BOX_CRICKET, points: DEFAULT_POINTS,
};
const plan = { startsOn: '2027-01-10', startsAt: '18:00', minutesApart: 60, matchesPerDay: 2 };
const squad = (count) => Array.from({ length: count }, (_, i) => `Player ${i + 1}`);

let count = 0;
async function person(name) {
  const user = await User.create({ name, email: `m${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  const call = (method) => (path, body) =>
    request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
  return { id: user.id, get: call('get'), post: call('post'), put: call('put'), del: call('delete') };
}

let organizer, scorer, stranger, id;
const base = () => `/tournaments/${id}`;
const view = async () => (await organizer.get(base())).body;
const matches = async (who = organizer) => (await who.get(`${base()}/matches`)).body.matches;
const addTeam = (name, players = 9) =>
  organizer.post(`${base()}/teams`, { name, shortName: name.slice(0, 3), players: squad(players) });
const invite = async (who) => who.post(`/scorer-invites/${(await view()).scoring.token}`);

beforeEach(async () => {
  [organizer, scorer, stranger] = await Promise.all(['Olive', 'Sana', 'Sam'].map(person));
  id = (await organizer.post('/tournaments', details)).body.tournament.id;
  for (const name of ['Panthers', 'Kings', 'Owls']) await addTeam(name);
});

describe('fixtures', () => {
  it('draws every pair once, with days and times', async () => {
    expect((await organizer.post(`${base()}/matches`, plan)).body).toEqual({ created: 3 });
    const list = await matches();
    expect(list.map(({ number, playsOn, startsAt }) => [number, playsOn, startsAt])).toEqual([
      [1, '2027-01-10', '18:00'], [2, '2027-01-10', '19:00'], [3, '2027-01-11', '18:00'],
    ]);
    expect(list[0]).toMatchObject({ status: 'SCHEDULED', scorer: null, toss: null, canScore: true });
    expect((await view()).matchCount).toBe(3);
  });

  it('are listed for everyone in the tournament, next one first', async () => {
    await organizer.post(`${base()}/matches`, plan);
    const [first, second] = await matches();
    await Match.updateOne({ _id: first.id }, { playsOn: '2020-01-01' });
    await Match.updateOne({ _id: second.id }, { status: 'LIVE' });
    const { upcoming, results } = (await organizer.get('/my-matches')).body;
    expect(upcoming.map(({ number }) => number)).toEqual([2, 3, 1]);
    expect(results).toEqual([]);
    expect((await stranger.get('/my-matches')).body).toEqual({ upcoming: [], results: [] });
  });

  it('adds only the missing matches for a late team', async () => {
    await organizer.post(`${base()}/matches`, plan);
    expect((await organizer.post(`${base()}/matches`, plan)).body).toEqual({ created: 0 });
    await addTeam('Late');
    expect((await organizer.post(`${base()}/matches`, { ...plan, startsOn: null })).body).toEqual({ created: 3 });
    const list = await matches();
    expect(list).toHaveLength(6);
    expect(list.slice(3).every((m) => m.playsOn === null && [m.home.name, m.away.name].includes('Late'))).toBe(true);
  });

  it('creates one set when the button is pressed twice', async () => {
    await Promise.all([1, 2].map(() => organizer.post(`${base()}/matches`, plan)));
    expect(await matches()).toHaveLength(3);
  });

  it('leaves out teams that are not approved, and needs two', async () => {
    const { teams } = await view();
    for (const team of teams.slice(0, 2)) await organizer.put(`${base()}/teams/${team.id}/status`, { status: 'REJECTED' });
    const res = await organizer.post(`${base()}/matches`, plan);
    expect([res.status, res.body.error.code]).toEqual([409, 'NOT_ENOUGH_TEAMS']);
  });

  it('protects teams in the fixtures until their matches are deleted', async () => {
    await organizer.post(`${base()}/matches`, plan);
    const team = `${base()}/teams/${(await view()).teams[0].id}`;
    expect((await organizer.del(team)).body.error.code).toBe('IN_FIXTURES');
    expect((await organizer.put(`${team}/status`, { status: 'REJECTED' })).status).toBe(409);
    expect((await organizer.del(`${base()}/matches`)).status).toBe(204);
    expect((await organizer.del(team)).status).toBe(204);
  });

  it('is shown to members only, and changed by the organizer only', async () => {
    await organizer.post(`${base()}/matches`, plan);
    await invite(scorer);
    const [match] = await matches(scorer);
    const path = `${base()}/matches/${match.id}`;
    expect(match.canScore).toBe(false);
    expect((await stranger.get(`${base()}/matches`)).status).toBe(403);
    expect((await stranger.get(path)).status).toBe(403);
    const attempts = [
      scorer.post(`${base()}/matches`, plan), scorer.del(`${base()}/matches`), scorer.del(path),
      scorer.put(path, { playsOn: null, startsAt: null, scorerId: null }), scorer.del(`${path}/toss`),
    ];
    expect((await Promise.all(attempts)).map((res) => res.status)).toEqual([403, 403, 403, 403, 403]);
  });

  it('cannot be reached through another tournament', async () => {
    await organizer.post(`${base()}/matches`, plan);
    const [match] = await matches();
    const other = (await organizer.post('/tournaments', details)).body.tournament.id;
    expect((await organizer.get(`/tournaments/${other}/matches/${match.id}`)).status).toBe(404);
    expect((await organizer.del(`/tournaments/${other}/matches/${match.id}`)).status).toBe(403);
    expect((await organizer.get(`${base()}/matches/nonsense`)).status).toBe(404);
  });
});

describe('scorers', () => {
  it('join by link, once, and are listed for the organizer only', async () => {
    const { token } = (await view()).scoring;
    expect((await request(app).get(`/api/scorer-invites/${token}`)).body.tournament.name).toBe(details.name);
    expect((await request(app).post(`/api/scorer-invites/${token}`)).status).toBe(401);
    await scorer.post(`/scorer-invites/${token}`);
    expect((await scorer.post(`/scorer-invites/${token}`)).body).toEqual({ tournamentId: id });
    expect((await view()).scoring.scorers).toEqual([
      { id: organizer.id, name: 'Olive', isOrganizer: true }, { id: scorer.id, name: 'Sana', isOrganizer: false },
    ]);
    expect((await scorer.get(base())).body.scoring).toBeNull();
  });

  it('stop being able to join when the link is replaced', async () => {
    const { token } = (await view()).scoring;
    const fresh = (await organizer.post(`${base()}/scorers/reset`)).body.scoring.token;
    expect((await stranger.post(`/scorer-invites/${token}`)).status).toBe(404);
    expect((await scorer.post(`/scorer-invites/${fresh}`)).status).toBe(201);
  });

  it('lets an older tournament make its first link', async () => {
    await Tournament.updateOne({ _id: id }, { $unset: { scorerToken: 1 } });
    expect((await view()).scoring.token).toBeNull();
    await organizer.post(`${base()}/scorers/reset`);
    expect((await invite(scorer)).status).toBe(201);
  });

  it('are given a match, and lose it when removed', async () => {
    await organizer.post(`${base()}/matches`, plan);
    const path = `${base()}/matches/${(await matches())[0].id}`;
    const change = { playsOn: '2027-02-01', startsAt: '20:15', scorerId: scorer.id };
    expect((await organizer.put(path, change)).body.error.fields.scorerId).toMatch(/no longer/);
    await invite(scorer);
    expect((await organizer.put(path, change)).status).toBe(204);
    expect((await scorer.get(path)).body.match).toMatchObject({
      playsOn: '2027-02-01', startsAt: '20:15', canScore: true, isOrganizer: false, scorer: { name: 'Sana' },
    });
    await organizer.del(`${base()}/scorers/${scorer.id}`);
    expect((await scorer.get(path)).status).toBe(403);
    expect((await organizer.get(path)).body.match.scorer).toBeNull();
  });
});

describe('toss', () => {
  let path, match;
  const load = async () => (await organizer.get(path)).body.match;
  const ids = (side, size = 8) => match.squads[side].slice(0, size).map((player) => player.id);
  const toss = (change) => ({ winner: 'home', decision: 'BAT', home: ids('home'), away: ids('away'), ...change });

  beforeEach(async () => {
    await organizer.post(`${base()}/matches`, plan);
    path = `${base()}/matches/${(await matches())[0].id}`;
    match = await load();
  });

  it('is recorded by the assigned scorer, with both sides', async () => {
    await invite(scorer);
    expect((await scorer.put(`${path}/toss`, toss())).status).toBe(403);
    await organizer.put(path, { playsOn: null, startsAt: null, scorerId: scorer.id });
    expect((await scorer.put(`${path}/toss`, toss())).status).toBe(204);
    const saved = await load();
    expect(saved).toMatchObject({ status: 'TOSS', toss: { winner: 'home', decision: 'BAT' } });
    expect(saved.sides.home).toEqual(match.squads.home.slice(0, 8));
  });

  it('keeps the rules as they were at the toss', async () => {
    await organizer.put(`${path}/toss`, toss());
    await organizer.put(base(), { ...details, rules: { ...details.rules, oversPerInnings: 10 } });
    expect((await load()).rules.oversPerInnings).toBe(6);
    await organizer.del(`${path}/toss`);
    expect(await load()).toMatchObject({ status: 'SCHEDULED', toss: null, sides: { home: [], away: [] }, rules: { oversPerInnings: 10 } });
  });

  it('checks each side', async () => {
    const problem = async (change) => (await organizer.put(`${path}/toss`, toss(change))).body.error.fields;
    expect(await problem({ home: ids('home', 9) })).toEqual({ home: 'Pick 8 players or fewer' });
    expect(await problem({ away: ids('away', 2) })).toEqual({ away: 'Pick at least 3, so every over can be bowled' });
    expect(await problem({ home: ids('away') })).toEqual({ home: 'Someone here is no longer in the squad' });
    expect(await problem({ home: [...ids('home', 7), ids('home')[0]] })).toHaveProperty('home');
    expect(await problem({ winner: 'nobody' })).toHaveProperty('winner');
    expect((await load()).status).toBe('SCHEDULED');
  });

  it('protects the match and its players until it is cleared', async () => {
    await organizer.put(`${path}/toss`, toss());
    const [picked] = match.squads.home;
    const spare = match.squads.home[8];
    const player = (one) => `${base()}/teams/${match.home.id}/players/${one.id}`;
    expect((await organizer.del(path)).status).toBe(409);
    expect((await organizer.del(player(picked))).status).toBe(409);
    expect((await organizer.del(player(spare))).status).toBe(204);
    await organizer.del(`${base()}/matches`);
    expect(await matches()).toHaveLength(1);
    await organizer.del(`${path}/toss`);
    expect((await organizer.del(path)).status).toBe(204);
  });

  it('cannot be changed once the match is live', async () => {
    await organizer.put(`${path}/toss`, toss());
    await Match.updateOne({ _id: match.id }, { status: 'LIVE' });
    expect((await organizer.put(`${path}/toss`, toss())).body.error.code).toBe('MATCH_STARTED');
    expect((await organizer.del(`${path}/toss`)).status).toBe(409);
  });
});
