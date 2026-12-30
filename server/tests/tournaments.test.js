import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_POINTS, RULES_PRESETS } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { Player } from '../src/modules/teams/player.model.js';
import { Team } from '../src/modules/teams/team.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const app = createApp({ env, getDatabaseState: () => 'connected' });
const tokens = createTokens(env.JWT_SECRET);
const details = {
  name: 'Sunday Box League', venue: 'Turf 9', startsOn: '2027-01-10',
  rules: RULES_PRESETS.BOX_CRICKET, points: DEFAULT_POINTS,
};
const team = (name = 'Panthers', extra = {}) => ({ name, shortName: 'PAN', players: ['Dev', 'Imran'], ...extra });

let count = 0;
// Returns a client signed in as a new user.
async function person(name) {
  const user = await User.create({ name, email: `p${(count += 1)}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  const call = (method) => (path, body) =>
    request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
  return { id: user.id, get: call('get'), post: call('post'), put: call('put'), del: call('delete') };
}

let organizer, captain, stranger, id, link;
const view = async (who) => (await who.get(`/tournaments/${id}`)).body;

beforeEach(async () => {
  [organizer, captain, stranger] = await Promise.all(['Olive', 'Cara', 'Sam'].map(person));
  id = (await organizer.post('/tournaments', details)).body.tournament.id;
  link = `/registrations/${(await view(organizer)).registration.token}`;
});

describe('tournaments', () => {
  it('makes the creator the organizer', async () => {
    expect(await view(organizer)).toMatchObject({
      isOrganizer: true, tournament: details, registration: { open: true }, teams: [],
    });
    const { tournaments } = (await organizer.get('/tournaments/mine')).body;
    expect(tournaments).toEqual([
      { id, name: details.name, venue: 'Turf 9', startsOn: '2027-01-10', roles: ['ORGANIZER'], myTeam: null, champion: null, teamCount: 0, matchCount: 0, playedCount: 0 },
    ]);
  });

  it('is hidden from everyone else', async () => {
    expect((await stranger.get(`/tournaments/${id}`)).status).toBe(403);
    expect((await stranger.get('/tournaments/not-an-id')).status).toBe(403);
    expect((await stranger.get('/tournaments/mine')).body.tournaments).toEqual([]);
    expect((await request(app).get('/api/tournaments/mine')).status).toBe(401);
  });

  it('lets only the organizer change it', async () => {
    const rules = { ...details.rules, wicketPenaltyRuns: 5 };
    expect((await stranger.put(`/tournaments/${id}`, details)).status).toBe(403);
    expect((await organizer.put(`/tournaments/${id}`, { ...details, rules })).status).toBe(200);
    expect((await view(organizer)).tournament.rules).toEqual(rules);
  });

  it('names the rule that is wrong', async () => {
    const rules = { ...details.rules, maxOversPerBowler: 1, playersPerSide: 5 };
    const res = await organizer.post('/tournaments', { ...details, rules });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty(['rules.maxOversPerBowler']);
  });
});

describe('registration link', () => {
  it('shows the rules without signing in, but needs an account to enter', async () => {
    const res = await request(app).get(`/api${link}`);
    expect(res.body.tournament).toEqual({
      name: details.name, venue: 'Turf 9', startsOn: '2027-01-10', rules: details.rules, open: true,
    });
    expect((await request(app).post(`/api${link}`).send(team())).status).toBe(401);
  });

  it('enters a pending team with the captain in the squad once', async () => {
    const res = await captain.post(link, team('Panthers', { players: ['Dev', 'cara', 'Imran'] }));
    expect(res.status).toBe(201);
    const [entered] = (await view(captain)).teams;
    expect(entered).toMatchObject({ status: 'PENDING', captainName: 'Cara', canEdit: true });
    expect(entered.players.map((p) => p.name)).toEqual(['Cara', 'Dev', 'Imran']);
    expect((await Player.findOne({ teamId: entered.id, name: 'Cara' })).userId.toString()).toBe(captain.id);
    expect((await captain.get('/tournaments/mine')).body.tournaments[0]).toMatchObject({
      roles: [], myTeam: { name: 'Panthers', status: 'PENDING' }, teamCount: 0, matchCount: 0, playedCount: 0,
    });
  });

  it('keeps the roles and the captain chosen when entering', async () => {
    const players = [{ name: 'Dev', role: 'KEEPER', isCaptain: true }, { name: 'Imran' }];
    await captain.post(link, team('Panthers', { players, captainRole: 'BOWLER' }));
    const marks = (await view(captain)).teams[0].players.map(({ name, role, isCaptain }) => [name, role, isCaptain]);
    expect(marks).toEqual([['Cara', 'BOWLER', false], ['Dev', 'KEEPER', true], ['Imran', null, false]]);
  });

  it('allows a captain who is not playing', async () => {
    await captain.post(link, team('Panthers', { captainPlays: false }));
    expect((await view(captain)).teams[0].players).toHaveLength(2);
  });

  it('rejects a second team, a taken name, and a full squad', async () => {
    await captain.post(link, team());
    expect((await captain.post(link, team('Second'))).body.error.code).toBe('ALREADY_REGISTERED');
    expect((await stranger.post(link, team(' PANTHERS '))).body.error.fields).toHaveProperty('name');
    const players = Array.from({ length: 25 }, (_, i) => `Player ${i}`);
    expect((await stranger.post(link, team('Big', { players }))).body.error.fields).toHaveProperty('players');
    expect(await Team.countDocuments({ tournamentId: id })).toBe(1);
  });

  it('can be closed and reopened', async () => {
    await organizer.put(`/tournaments/${id}/registration`, { open: false });
    expect((await captain.post(link, team())).body.error.code).toBe('REGISTRATION_CLOSED');
    await organizer.put(`/tournaments/${id}/registration`, { open: true });
    expect((await captain.post(link, team())).status).toBe(201);
  });

  it('stops working when the organizer makes a new one', async () => {
    const res = await organizer.post(`/tournaments/${id}/registration/reset`);
    expect((await request(app).get(`/api${link}`)).status).toBe(404);
    expect((await captain.post(`/registrations/${res.body.registration.token}`, team())).status).toBe(201);
  });

  it('is only shown to and managed by the organizer', async () => {
    await captain.post(link, team());
    expect((await view(captain)).registration).toBeNull();
    expect((await captain.put(`/tournaments/${id}/registration`, { open: false })).status).toBe(403);
    expect((await captain.post(`/tournaments/${id}/registration/reset`)).status).toBe(403);
  });
});

describe('teams', () => {
  let teamPath;
  beforeEach(async () => {
    const { teamId } = (await captain.post(link, team())).body;
    teamPath = `/tournaments/${id}/teams/${teamId}`;
  });
  const rolesOf = async (who) => (await who.get('/tournaments/mine')).body.tournaments[0]?.roles;

  it('gives the captain a role only while the team is approved', async () => {
    expect((await captain.put(`${teamPath}/status`, { status: 'APPROVED' })).status).toBe(403);
    expect((await organizer.put(`${teamPath}/status`, { status: 'APPROVED' })).status).toBe(204);
    await organizer.put(`${teamPath}/status`, { status: 'APPROVED' });
    expect(await rolesOf(captain)).toEqual(['CAPTAIN']);
    await organizer.put(`${teamPath}/status`, { status: 'REJECTED' });
    expect(await rolesOf(captain)).toEqual([]);
  });

  it('shows captains other teams only once they are approved', async () => {
    const { teamId } = (await stranger.post(link, team('Rivals'))).body;
    const names = async (who) => (await view(who)).teams.map((t) => t.name);
    expect(await names(captain)).toEqual(['Panthers']);
    expect(await names(organizer)).toEqual(['Panthers', 'Rivals']);
    await organizer.put(`/tournaments/${id}/teams/${teamId}/status`, { status: 'APPROVED' });
    expect(await names(captain)).toEqual(['Panthers', 'Rivals']);
    expect((await view(captain)).teams[1].canEdit).toBe(false);
  });

  it('lets the captain and organizer edit the squad, and nobody else', async () => {
    expect((await captain.post(`${teamPath}/players`, { players: ['Zoya', 'Kabir'] })).status).toBe(204);
    expect((await organizer.put(teamPath, { name: 'Pune Panthers', shortName: 'pp' })).status).toBe(204);
    const [updated] = (await view(captain)).teams;
    expect(updated).toMatchObject({ name: 'Pune Panthers', shortName: 'PP' });
    expect(updated.players).toHaveLength(5);
    await captain.del(`${teamPath}/players/${updated.players[1].id}`);
    expect((await view(captain)).teams[0].players).toHaveLength(4);

    for (const attempt of [
      stranger.post(`${teamPath}/players`, { players: ['X Y'] }),
      stranger.put(teamPath, { name: 'Hacked', shortName: 'HAX' }),
      stranger.del(`${teamPath}/players/${updated.players[0].id}`),
      captain.del(teamPath),
    ]) expect((await attempt).status).toBe(403);
  });

  it('keeps what each player does, with one captain a team', async () => {
    const [{ players }] = (await view(captain)).teams;
    const set = (who, player, body) => who.put(`${teamPath}/players/${player.id}`, body);
    expect(players[0]).toMatchObject({ role: null, isCaptain: true });
    expect((await set(captain, players[1], { role: 'KEEPER', isCaptain: true })).status).toBe(204);
    const updated = (await view(captain)).teams[0].players;
    expect(updated.map(({ role, isCaptain }) => [role, isCaptain]).slice(0, 2)).toEqual([[null, false], ['KEEPER', true]]);
    expect((await set(captain, players[1], { role: 'UMPIRE', isCaptain: false })).status).toBe(400);
    expect((await set(captain, { id: 'nobody' }, { role: null, isCaptain: false })).status).toBe(404);
    expect((await set(stranger, players[1], { role: null, isCaptain: false })).status).toBe(403);
  });

  it('adds players with their roles, and a new captain replaces the old one', async () => {
    const add = (players) => captain.post(`${teamPath}/players`, { players });
    expect((await add([{ name: 'Zoya', role: 'ALL_ROUNDER', isCaptain: true }, { name: 'Kabir', role: 'BATTER' }])).status).toBe(204);
    const { players } = (await view(captain)).teams[0];
    expect(players.filter((p) => p.isCaptain).map((p) => p.name)).toEqual(['Zoya']);
    expect(players.slice(-2).map((p) => p.role)).toEqual(['ALL_ROUNDER', 'BATTER']);
    expect((await add([{ name: 'Al Bo', isCaptain: true }, { name: 'Cy Do', isCaptain: true }])).body.error.fields).toHaveProperty('players');
    expect((await add([{ name: 'Al Bo', role: 'UMPIRE' }])).status).toBe(400);
  });

  it('lets the organizer play in a team they add', async () => {
    const me = { role: 'BATTER', isCaptain: false };
    const add = (name, extra) => organizer.post(`/tournaments/${id}/teams`, team(name, extra));
    const both = { me: { ...me, isCaptain: true }, players: [{ name: 'Dev', isCaptain: true }] };
    expect((await add('Owls', both)).body.error.fields).toHaveProperty('players');
    expect((await add('Owls', { me })).status).toBe(201);
    const owls = (await view(organizer)).teams.find((t) => t.name === 'Owls');
    expect(owls.players[0]).toMatchObject({ role: 'BATTER', isMe: true, isLinked: true });
    expect(owls.players[1]).toMatchObject({ name: 'Dev', isMe: false, isLinked: false });
    expect((await view(captain)).teams.flatMap((t) => t.players).filter((p) => p.isMe)).toHaveLength(1);
    expect((await add('Hawks', { me })).body.error.code).toBe('ALREADY_PLAYING');
    expect((await view(organizer)).teams.some((t) => t.name === 'Hawks')).toBe(false);
  });

  it('lets whoever manages a team say which player they are, once', async () => {
    const { players } = (await view(captain)).teams[0];
    const isMe = (who, player) => who.post(`${teamPath}/players/${player.id}/me`);
    expect((await isMe(organizer, players[1])).body.error.code).toBe('NOT_APPROVED');
    await organizer.put(`${teamPath}/status`, { status: 'APPROVED' });
    expect((await isMe(stranger, players[1])).status).toBe(403);
    expect((await isMe(organizer, players[0])).body.error.code).toBe('ALREADY_LINKED');
    expect((await isMe(captain, players[1])).body.error.code).toBe('ALREADY_PLAYING');
    expect((await isMe(organizer, players[1])).status).toBe(204);
    expect((await view(organizer)).teams[0].players[1]).toMatchObject({ isMe: true, isLinked: true });
    expect((await isMe(organizer, players[2])).body.error.code).toBe('ALREADY_PLAYING');
    // Unlinking takes away the player's role only.
    expect((await organizer.del(`${teamPath}/players/${players[1].id}/link`)).status).toBe(204);
    expect((await isMe(organizer, players[2])).status).toBe(204);
  });

  it('adds a pasted list completely or not at all', async () => {
    const res = await captain.post(`${teamPath}/players`, { players: ['New One', 'dev'] });
    expect(res.body.error.fields.players).toMatch(/dev is already in the squad/);
    expect((await view(captain)).teams[0].players).toHaveLength(3);
  });

  it('keeps teams separate between tournaments', async () => {
    const other = (await stranger.post('/tournaments', details)).body.tournament.id;
    const path = teamPath.replace(id, other);
    expect((await stranger.del(path)).status).toBe(403);
    expect((await stranger.put(`${path}/status`, { status: 'APPROVED' })).status).toBe(403);
  });

  it('lets the organizer add approved teams and remove any team', async () => {
    expect((await captain.post(`/tournaments/${id}/teams`, team('Extra'))).status).toBe(403);
    expect((await organizer.post(`/tournaments/${id}/teams`, team('Extra'))).status).toBe(201);
    expect((await organizer.post(`/tournaments/${id}/teams`, team('Another'))).status).toBe(201);
    expect((await view(organizer)).teams[1]).toMatchObject({ status: 'APPROVED', captainName: null });
    await organizer.put(`${teamPath}/status`, { status: 'APPROVED' });
    await organizer.del(teamPath);
    expect((await view(organizer)).teams.map((t) => t.name)).toEqual(['Extra', 'Another']);
    expect(await rolesOf(captain)).toBeUndefined();
    expect(await Player.countDocuments({ teamId: teamPath.split('/').at(-1) })).toBe(0);
  });
});
