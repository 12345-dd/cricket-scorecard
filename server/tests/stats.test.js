import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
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
async function person(name = 'Olive') {
  const user = await User.create({ name, email: `u${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  return (method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
}

// A tournament where Asha of Panthers scores 6 and Kings make 1.
async function playCup(call, name) {
  const { id } = (await call('post', '/tournaments', { name, venue: '', startsOn: null, rules, points: DEFAULT_POINTS })).body.tournament;
  for (const team of ['Panthers', 'Kings']) {
    await call('post', `/tournaments/${id}/teams`, { name: team, shortName: team.slice(0, 3), players: ['Asha', 'Bela', 'Chitra'] });
  }
  await call('post', `/tournaments/${id}/matches`, { startsOn: null, startsAt: '18:00', minutesApart: 60, matchesPerDay: 3 });
  const [{ id: matchId }] = (await call('get', `/tournaments/${id}/matches`)).body.matches;
  const path = `/tournaments/${id}/matches/${matchId}`;
  const { match } = (await call('get', path)).body;
  const [home, away] = [match.squads.home, match.squads.away].map((squad) => squad.map((player) => player.id));
  await call('put', `${path}/toss`, { winner: 'home', decision: 'BAT', home, away });
  const over = (bat, bowl, runs) => [
    { type: 'BATTER_IN', playerId: bat[0] }, { type: 'BATTER_IN', playerId: bat[1] }, { type: 'BOWLER_CHANGED', playerId: bowl[2] },
    { type: 'DELIVERY', runs, boundary: runs === 6 }, ...Array.from({ length: 5 }, () => ({ type: 'DELIVERY', runs: 0 })),
  ];
  const events = [...over(home, away, 6).map((event) => ({ innings: 1, event })), ...over(away, home, 1).map((event) => ({ innings: 2, event }))];
  const { status } = await call('post', `${path}/events`, { entries: events.map((entry, index) => ({ id: randomUUID(), seq: index + 1, ...entry })) });
  expect(status).toBe(200);
  const { teams } = (await call('get', `/tournaments/${id}`)).body;
  return { id, matchId, hero: home[0], teams, heroPath: `/tournaments/${id}/teams/${teams.find(({ id: teamId }) => teamId === match.home.id).id}/players/${home[0]}` };
}

let organizer, cup;
beforeEach(async () => {
  organizer = await person();
  cup = await playCup(organizer, 'Cup');
});
const linkOf = async ({ heroPath }) => (await organizer('post', `${heroPath}/link`)).body.token;

describe('tournament stats', () => {
  it('add up finished matches for everyone who played', async () => {
    const { body } = await organizer('get', `/tournaments/${cup.id}/stats`);
    expect(body.matchCount).toBe(1);
    expect(body.players).toHaveLength(6);
    expect(body.players.find(({ id }) => id === cup.hero)).toMatchObject({ name: 'Asha', isMe: false, stats: { matches: 1, batting: { runs: 6, sixes: 1 }, impact: 6 } });
  });

  it('show one player’s matches', async () => {
    const { body } = await organizer('get', `/tournaments/${cup.id}/stats/${cup.hero}`);
    expect(body.games).toMatchObject([{ id: cup.matchId, outcome: 'W', tournament: { name: 'Cup' }, line: { batting: { runs: 6 }, bowling: null } }]);
    expect((await organizer('get', `/tournaments/${cup.id}/stats/nonsense`)).status).toBe(404);
    const other = await playCup(organizer, 'Other');
    expect((await organizer('get', `/tournaments/${cup.id}/stats/${other.hero}`)).status).toBe(404);
  });

  it('are only for people in the tournament', async () => {
    const stranger = await person();
    expect((await stranger('get', `/tournaments/${cup.id}/stats`)).status).toBe(403);
    expect((await stranger('get', `/tournaments/${cup.id}/stats/${cup.hero}`)).status).toBe(403);
  });
});

describe('a player’s own link', () => {
  it('shows whose name it is, and gives them the tournament and their stats', async () => {
    const asha = await person('Asha');
    expect((await asha('get', '/career')).body).toMatchObject({ isLinked: false, games: [], stats: { matches: 0 } });
    const token = await linkOf(cup);
    expect(await linkOf(cup)).toBe(token);
    const invite = await request(app).get(`/api/player-invites/${token}`);
    expect(invite.body).toMatchObject({ player: { name: 'Asha' }, team: { name: 'Panthers' }, tournament: { name: 'Cup' } });
    expect((await request(app).post(`/api/player-invites/${token}`)).status).toBe(401);

    expect((await asha('post', `/player-invites/${token}`)).body).toEqual({ tournamentId: cup.id });
    const { players } = (await asha('get', `/tournaments/${cup.id}/stats`)).body;
    expect(players.filter(({ isMe }) => isMe).map(({ id }) => id)).toEqual([cup.hero]);
    const { teams } = (await organizer('get', `/tournaments/${cup.id}`)).body;
    expect(teams.flatMap((team) => team.players).filter(({ isLinked }) => isLinked).map(({ id }) => id)).toEqual([cup.hero]);
    expect((await asha('get', '/tournaments/mine')).body.tournaments).toMatchObject([{ roles: ['PLAYER'] }]);
  });

  it('works once, for one person', async () => {
    const token = await linkOf(cup);
    const [one, two] = [await person(), await person()];
    const replies = await Promise.all([one, two].map((who) => who('post', `/player-invites/${token}`)));
    expect(replies.map(({ status }) => status).sort()).toSatisfy(([a, b]) => a === 201 && [404, 409].includes(b));
    const loser = replies[0].status === 201 ? two : one;
    expect((await loser('get', `/tournaments/${cup.id}/stats`)).status).toBe(403);
    expect((await organizer('post', `${cup.heroPath}/link`)).body.error.code).toBe('ALREADY_LINKED');
  });

  it('is not lost when the button is pressed twice', async () => {
    const asha = await person();
    const token = await linkOf(cup);
    const replies = await Promise.all([1, 2, 3].map(() => asha('post', `/player-invites/${token}`)));
    expect(replies.some(({ status }) => status === 201)).toBe(true);
    expect((await asha('get', `/tournaments/${cup.id}/stats`)).status).toBe(200);
  });

  it('gives one person one name in a tournament', async () => {
    const asha = await person();
    await asha('post', `/player-invites/${await linkOf(cup)}`);
    const other = cup.teams.flatMap((team) => team.players.map((player) => ({ team, player }))).find(({ player }) => player.id !== cup.hero);
    const { token } = (await organizer('post', `/tournaments/${cup.id}/teams/${other.team.id}/players/${other.player.id}/link`)).body;
    expect((await asha('post', `/player-invites/${token}`)).body.error.code).toBe('ALREADY_PLAYING');
    expect((await asha('get', `/tournaments/${cup.id}/stats`)).status).toBe(200);
  });

  it('can be taken back', async () => {
    const asha = await person();
    const token = await linkOf(cup);
    expect((await asha('post', `${cup.heroPath}/link`)).status).toBe(403);
    await asha('post', `/player-invites/${token}`);
    expect((await organizer('delete', `${cup.heroPath}/link`)).status).toBe(204);
    expect((await asha('get', '/career')).body.isLinked).toBe(false);
    expect((await asha('get', `/tournaments/${cup.id}`)).status).toBe(403);
    expect(await linkOf(cup)).not.toBe(token);
  });
});

it('a career adds up every tournament', async () => {
  const asha = await person();
  const second = await playCup(organizer, 'Second');
  for (const one of [cup, second]) await asha('post', `/player-invites/${await linkOf(one)}`);
  const { body } = await asha('get', '/career');
  expect(body).toMatchObject({ isLinked: true, stats: { matches: 2, batting: { runs: 12, sixes: 2, average: null } } });
  expect(body.games.map(({ tournament }) => tournament.name).sort()).toEqual(['Cup', 'Second']);
});

it('a player’s place in the tournament follows their team', async () => {
  const id = (await organizer('post', '/tournaments', { name: 'New', venue: '', startsOn: null, rules, points: DEFAULT_POINTS })).body.tournament.id;
  const teamId = (await organizer('post', `/tournaments/${id}/teams`, { name: 'Owls', shortName: 'OWL', players: ['Asha', 'Bela'] })).body.team.id;
  const [{ id: playerId }, { id: otherId }] = (await organizer('get', `/tournaments/${id}`)).body.teams[0].players;
  const path = `/tournaments/${id}/teams/${teamId}`;
  const [asha, bela] = [await person(), await person()];
  for (const [who, player] of [[asha, playerId], [bela, otherId]]) {
    await who('post', `/player-invites/${(await organizer('post', `${path}/players/${player}/link`)).body.token}`);
  }
  const canOpen = async (who) => (await who('get', `/tournaments/${id}`)).status === 200;
  await organizer('put', `${path}/status`, { status: 'REJECTED' });
  expect(await canOpen(asha)).toBe(false);
  expect((await organizer('post', `${path}/players/${playerId}/link`)).body.error.code).toBe('NOT_APPROVED');
  await organizer('put', `${path}/status`, { status: 'APPROVED' });
  expect(await canOpen(asha)).toBe(true);
  await organizer('delete', `${path}/players/${playerId}`);
  expect([await canOpen(asha), await canOpen(bela)]).toEqual([false, true]);
  await organizer('delete', path);
  expect(await canOpen(bela)).toBe(false);
});
