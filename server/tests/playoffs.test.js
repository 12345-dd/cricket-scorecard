import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FORMAT, DEFAULT_POINTS, RULES_PRESETS } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { Tournament } from '../src/modules/tournaments/tournament.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const tokens = createTokens(env.JWT_SECRET);
const app = createApp({ env, getDatabaseState: () => 'connected' });
const rules = { ...RULES_PRESETS.ICC_T20, oversPerInnings: 1, playersPerSide: 3, maxOversPerBowler: 1 };
const details = { name: 'Cup', venue: '', startsOn: null, rules, points: DEFAULT_POINTS };
const plan = { startsOn: '2027-01-10', startsAt: '18:00', minutesApart: 60, matchesPerDay: 2 };
const NAMES = ['Aces', 'Bolts', 'Cubs', 'Dukes', 'Eagles'];

let call, base;
beforeEach(async () => {
  const user = await User.create({ name: 'Olive', email: `${randomUUID()}@example.com`, passwordHash: 'unused' });
  const token = await tokens.signAccessToken(user.id);
  call = async (method, path, body) => request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
});

const change = (format) => call('put', base, { ...details, format: { ...DEFAULT_FORMAT, ...format } });
const addTeam = (name) => call('post', `${base}/teams`, { name, shortName: name.slice(0, 3), players: ['Asha', 'Bela', 'Chitra'] });
const draw = () => call('post', `${base}/matches`, plan);
const fixtures = async () => (await call('get', `${base}/matches`)).body;
const table = async () => (await call('get', `${base}/standings`)).body;
const view = async () => (await call('get', base)).body;
const stage = async (key) => (await fixtures()).matches.find((match) => match.stage === key);

async function setUp(format, teamCount) {
  const { body } = await call('post', '/tournaments', { ...details, format: { ...DEFAULT_FORMAT, ...format } });
  base = `/tournaments/${body.tournament.id}`;
  for (const name of NAMES.slice(0, teamCount)) await addTeam(name);
}

const openers = (batting, bowling) => [
  { type: 'BATTER_IN', playerId: batting[0] }, { type: 'BATTER_IN', playerId: batting[1] }, { type: 'BOWLER_CHANGED', playerId: bowling[0] },
];

async function toss(match) {
  const path = `${base}/matches/${match.id}`;
  const { squads } = (await call('get', path)).body.match;
  const [home, away] = [squads.home, squads.away].map((squad) => squad.map(({ id }) => id));
  const res = await call('put', `${path}/toss`, { winner: 'home', decision: 'BAT', home, away });
  expect(res.status).toBe(204);
  return { path, home, away };
}

const send = (path, from, entries) =>
  call('post', `${path}/events`, { entries: entries.map((entry, index) => ({ id: randomUUID(), seq: from + index, ...entry })) });

// The winner scores more. Without one, the match is tied. Returns what is needed to add to the log.
async function play(match, winner) {
  const { path, home, away } = await toss(match);
  const homeWins = winner === match.home.name;
  if (winner) expect([match.home.name, match.away.name]).toContain(winner);
  const ball = (runs) => ({ type: 'DELIVERY', runs, boundary: runs === 4 });
  const first = [...openers(home, away), ...[homeWins ? 4 : 0, 0, 0, 0, 0, 0].map(ball)];
  const second = [...openers(away, home), ...(winner && !homeWins ? [4] : [0, 0, 0, 0, 0, 0]).map(ball)];
  const log = [...first.map((event) => ({ innings: 1, event })), ...second.map((event) => ({ innings: 2, event }))];
  expect((await send(path, 1, log)).status).toBe(200);
  return { path, home, away, next: log.length + 1 };
}

// The team earlier in the alphabet always wins.
const better = ({ home, away }) => [home.name, away.name].sort()[0];
async function playLeague() {
  for (const match of (await fixtures()).matches.filter((item) => !item.stage)) await play(match, better(match));
}

describe('a league', () => {
  it('crowns the top of the table after the last match', async () => {
    await setUp({ meetings: 2 }, 3);
    expect((await fixtures()).missing).toBe(6);
    expect((await draw()).body).toEqual({ created: 6 });
    const { matches, missing } = await fixtures();
    expect(missing).toBe(0);
    for (const match of matches.slice(0, 5)) await play(match, better(match));
    expect((await view()).champion).toBeNull();
    await play(matches[5], better(matches[5]));
    expect((await view()).champion.name).toBe('Aces');
    expect((await call('get', '/tournaments/mine')).body.tournaments[0].champion.name).toBe('Aces');
  });

  it('keeps to the number of matches asked for', async () => {
    await setUp({ leagueMatches: 4 }, 4);
    expect((await draw()).body).toEqual({ created: 4 });
    expect((await draw()).body).toEqual({ created: 0 });
  });

  it('works out a champion for tournaments finished before there were any', async () => {
    await setUp({}, 2);
    await draw();
    await playLeague();
    await Tournament.updateOne({}, { $unset: { championId: 1, format: 1, seeds: 1 } });
    const { champion, tournament } = await view();
    expect([champion.name, tournament.format]).toEqual(['Aces', DEFAULT_FORMAT]);
  });
});

describe('playoffs', () => {
  it('go from the league through the semi-finals to a champion', async () => {
    await setUp({ type: 'LEAGUE_PLAYOFFS', playoffs: 'SEMIS' }, 4);
    await draw();
    expect((await fixtures()).matches).toHaveLength(6);
    expect((await table()).bracket.map(({ key, home, match }) => [key, home.team, match])).toEqual([['SF1', null, null], ['SF2', null, null], ['FINAL', null, null]]);
    await playLeague();

    const semi = await stage('SF1');
    expect([semi.home.name, semi.away.name, semi.playsOn]).toEqual(['Aces', 'Dukes', '2027-01-13']);
    expect(await stage('FINAL')).toBeUndefined();
    await play(semi, 'Dukes');
    await play(await stage('SF2'), 'Bolts');
    expect((await call('delete', `${base}/matches/${(await stage('FINAL')).id}`)).body.error.code).toBe('PLAYOFF_MATCH');
    await play(await stage('FINAL'), 'Bolts');

    const { champion, rows, bracket, matchCount } = await table();
    expect([champion.name, matchCount, rows[0].team.name, rows[0].played]).toEqual(['Bolts', 6, 'Aces', 3]);
    expect(bracket.at(-1)).toMatchObject({ winnerId: champion.id, match: { status: 'COMPLETED' } });
    expect((await view()).champion).toEqual(champion);
  });

  it('take back the final when a semi-final is reopened', async () => {
    await setUp({ type: 'LEAGUE_PLAYOFFS', playoffs: 'FINAL' }, 3);
    await draw();
    const { matches } = await fixtures();
    await play(matches[0], better(matches[0]));
    await play(matches[1], better(matches[1]));
    const { path, next } = await play(matches[2], better(matches[2]));
    expect(await stage('FINAL')).toBeDefined();
    const { log } = (await call('get', `${path}/events`)).body;
    await send(path, next, [{ innings: 2, event: { type: 'EVENTS_VOIDED', targetIds: [log.at(-1).id] } }]);
    expect(await stage('FINAL')).toBeUndefined();
  });

  it('wait for a super over when tied, and send the higher team through if it is stopped', async () => {
    await setUp({ type: 'LEAGUE_PLAYOFFS', playoffs: 'FINAL' }, 2);
    await draw();
    await playLeague();
    const { path, home, away, next } = await play(await stage('FINAL'), null);
    expect((await view()).champion).toBeNull();
    const superOver = [...openers(away, home), { type: 'INNINGS_CLOSED', reason: 'ABANDONED' }].map((event) => ({ innings: 3, event }));
    expect((await send(path, next, superOver)).status).toBe(200);
    expect((await view()).champion.name).toBe('Aces');
  });

  it('stop the format and the league from changing once they start', async () => {
    await setUp({ type: 'LEAGUE_PLAYOFFS', playoffs: 'FINAL' }, 4);
    await draw();
    await playLeague();
    expect((await change({ type: 'LEAGUE_PLAYOFFS', playoffs: 'QUALIFIERS' })).status).toBe(200);
    expect((await fixtures()).matches.filter((match) => match.stage).map((match) => match.stage)).toEqual(['Q1', 'ELIM']);
    expect((await change({ type: 'LEAGUE_PLAYOFFS', playoffs: 'SEMIS' })).status).toBe(200);
    await play(await stage('SF1'), 'Aces');
    expect((await change({ type: 'LEAGUE_PLAYOFFS', playoffs: 'FINAL' })).body.error.code).toBe('PLAYOFFS_STARTED');
    expect((await change({ type: 'LEAGUE' })).body.error.code).toBe('PLAYOFFS_STARTED');
    expect((await change({ type: 'KNOCKOUT' })).body.error.code).toBe('FIXTURES_MADE');
    await addTeam('Eagles');
    expect((await draw()).body.error.code).toBe('PLAYOFFS_STARTED');
    // Details can still be saved, with or without the format.
    expect((await call('put', base, details)).body.tournament.format.playoffs).toBe('SEMIS');
  });
});

describe('a knockout', () => {
  beforeEach(() => setUp({ type: 'KNOCKOUT' }, 5));

  it('is drawn once and played down to one team', async () => {
    expect((await fixtures()).missing).toBe(4);
    const created = (await Promise.all([draw(), draw()])).map(({ body }) => body.created);
    expect(created.sort()).toEqual([0, 4]);
    // Five teams: one quarter-final, and one semi-final with both teams known.
    expect((await fixtures()).matches.map((match) => match.stage).sort()).toEqual(['QF1', 'SF2']);
    for (const key of ['QF1', 'SF1', 'SF2', 'FINAL']) {
      const match = await stage(key);
      await play(match, better(match));
    }
    expect((await table()).rows).toEqual([]);
    expect((await view()).champion.name).toBe('Aces');
    expect((await call('delete', `${base}/matches`)).body.error.code).toBe('KNOCKOUT_STARTED');
  });

  it('protects every team in the draw, and can be drawn again before it starts', async () => {
    await draw();
    const { teams } = await view();
    const removals = await Promise.all(teams.map(({ id }) => call('delete', `${base}/teams/${id}`)));
    expect(removals.map(({ status }) => status)).toEqual([409, 409, 409, 409, 409]);
    expect((await change({ type: 'LEAGUE' })).body.error.code).toBe('FIXTURES_MADE');
    expect((await call('delete', `${base}/matches`)).status).toBe(204);
    expect(await fixtures()).toEqual({ matches: [], missing: 4 });
    expect((await call('delete', `${base}/teams/${teams[0].id}`)).status).toBe(204);
    expect((await draw()).body).toEqual({ created: 3 });
  });
});
