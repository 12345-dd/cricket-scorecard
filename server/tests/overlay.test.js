import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_POINTS, RULES_PRESETS } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const tokens = createTokens(env.JWT_SECRET);
const publish = vi.fn();
const app = createApp({ env, getDatabaseState: () => 'connected', publish });
const rules = { ...RULES_PRESETS.ICC_T20, oversPerInnings: 2, playersPerSide: 3, maxOversPerBowler: 1 };

let count = 0;
async function person() {
  const user = await User.create({ name: 'Olive', email: `o${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  return (method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
}

async function makeTournament(call) {
  const details = { name: 'Cup', venue: '', startsOn: null, rules, points: DEFAULT_POINTS };
  const { id } = (await call('post', '/tournaments', details)).body.tournament;
  for (const name of ['Panthers', 'Kings']) {
    await call('post', `/tournaments/${id}/teams`, { name, shortName: name.slice(0, 3), players: ['Asha', 'Bela', 'Chitra'] });
  }
  await call('post', `/tournaments/${id}/matches`, { startsOn: null, startsAt: '18:00', minutesApart: 60, matchesPerDay: 3 });
  const [match] = (await call('get', `/tournaments/${id}/matches`)).body.matches;
  return { id, base: `/tournaments/${id}`, match, path: `/tournaments/${id}/matches/${match.id}` };
}

let call, cup;
beforeEach(async () => {
  publish.mockClear();
  call = await person();
  cup = await makeTournament(call);
});

const overlay = (token, id = cup.match.id) => request(app).get(`/api/live/${id}/overlay`).query(token);

it('shows the match only with its private link', async () => {
  const { token } = (await call('post', `${cup.path}/overlay`)).body;
  expect(token).toMatch(/^[\w-]{22}$/);
  // The same link every time.
  expect((await call('post', `${cup.path}/overlay`)).body.token).toBe(token);
  const shown = await overlay({ token });
  expect(shown.status).toBe(200);
  expect(shown.body.match).toMatchObject({ id: cup.match.id, status: 'SCHEDULED' });
  expect(JSON.stringify(shown.body)).not.toContain(token);

  const second = (await makeTournament(call)).match.id;
  for (const wrong of [await overlay({ token: 'nope' }), await overlay({}), await overlay({ token: '' }), await overlay({ 'token[$ne]': 'x' }), await overlay({ token }, second), await overlay({ token }, 'not-an-id')]) {
    expect([wrong.status, wrong.body.error.code]).toEqual([404, 'LINK_NOT_FOUND']);
  }
});

it('turns the old link off when a new one is made', async () => {
  const { token } = (await call('post', `${cup.path}/overlay`)).body;
  const fresh = (await call('post', `${cup.path}/overlay/reset`)).body.token;
  expect(fresh).not.toBe(token);
  expect(publish).toHaveBeenCalledWith(cup.match.id, 'match:changed');
  expect((await overlay({ token })).status).toBe(404);
  expect((await overlay({ token: fresh })).status).toBe(200);
});

it('keeps the link from people who only watch', async () => {
  await call('post', `${cup.path}/overlay`);
  const stranger = await person();
  expect((await stranger('post', `${cup.path}/overlay`)).status).toBe(403);
  expect((await stranger('post', `${cup.path}/overlay/reset`)).status).toBe(403);
  expect((await request(app).get(`/api/live/${cup.match.id}`)).body.match).not.toHaveProperty('overlayToken');
  expect((await call('get', cup.path)).body.match).not.toHaveProperty('overlayToken');
});
