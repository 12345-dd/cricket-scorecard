import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_POINTS, RULES_PRESETS } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const tokens = createTokens(env.JWT_SECRET);
const app = createApp({ env, getDatabaseState: () => 'connected' });
const rules = { ...RULES_PRESETS.ICC_T20, oversPerInnings: 1, playersPerSide: 3, maxOversPerBowler: 1 };

let count = 0;
async function person() {
  const user = await User.create({ name: 'Olive', email: `t${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  return (method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
}

let call, id;
beforeEach(async () => {
  call = await person();
  id = (await call('post', '/tournaments', { name: 'Cup', venue: '', startsOn: null, rules, points: DEFAULT_POINTS })).body.tournament.id;
  for (const name of ['Panthers', 'Kings', 'Owls']) {
    await call('post', `/tournaments/${id}/teams`, { name, shortName: name.slice(0, 3), players: ['Asha', 'Bela', 'Chitra'] });
  }
  await call('post', `/tournaments/${id}/matches`, { startsOn: null, startsAt: '18:00', minutesApart: 60, matchesPerDay: 3 });
});

const innings = (batting, bowling, ...balls) => [
  { type: 'BATTER_IN', playerId: batting[0] },
  { type: 'BATTER_IN', playerId: batting[1] },
  { type: 'BOWLER_CHANGED', playerId: bowling[0] },
  ...balls.map((runs) => ({ type: 'DELIVERY', runs, boundary: runs === 4 })),
];

async function play(match, homeBalls, awayBalls) {
  const path = `/tournaments/${id}/matches/${match.id}`;
  const { squads } = (await call('get', path)).body.match;
  const [home, away] = [squads.home, squads.away].map((squad) => squad.map((player) => player.id));
  await call('put', `${path}/toss`, { winner: 'home', decision: 'BAT', home, away });
  const events = [
    ...innings(home, away, ...homeBalls).map((event) => ({ innings: 1, event })),
    ...(awayBalls ? innings(away, home, ...awayBalls).map((event) => ({ innings: 2, event })) : []),
  ];
  const { status } = await call('post', `${path}/events`, { entries: events.map((entry, index) => ({ id: randomUUID(), seq: index + 1, ...entry })) });
  expect(status).toBe(200);
}

it('starts with every team level', async () => {
  const { body } = await call('get', `/tournaments/${id}/standings`);
  expect(body).toMatchObject({ matchCount: 3, playedCount: 0 });
  expect(body.rows.map(({ team, played, points }) => [team.name, played, points])).toEqual([['Panthers', 0, 0], ['Kings', 0, 0], ['Owls', 0, 0]]);
});

it('counts finished matches and leaves out the one being played', async () => {
  const { matches } = (await call('get', `/tournaments/${id}/matches`)).body;
  await play(matches[0], [4, 0, 0, 0, 0, 2], [0, 0, 0, 0, 0, 0]);
  await play(matches[1], [4, 4]);

  const { body } = await call('get', `/tournaments/${id}/standings`);
  expect(body.playedCount).toBe(1);
  expect(body.rows[0]).toMatchObject({ team: matches[0].home, played: 1, won: 1, points: 2, netRunRate: 6, form: ['W'] });
  expect(body.rows.at(-1)).toMatchObject({ team: matches[0].away, lost: 1, points: 0, netRunRate: -6, form: ['L'] });
});

it('is only for people in the tournament', async () => {
  const stranger = await person();
  expect((await stranger('get', `/tournaments/${id}/standings`)).status).toBe(403);
});
