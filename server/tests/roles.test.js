import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { ROLE } from '@cricket/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { errorHandler } from '../src/middleware/errors.js';
import { requireAuth } from '../src/middleware/require-auth.js';
import { requireTournamentRole } from '../src/middleware/require-tournament-role.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { Membership } from '../src/modules/tournaments/membership.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const env = parseEnv({});
const tokens = createTokens(env.JWT_SECRET);
const newId = () => new mongoose.Types.ObjectId().toString();
const [organizer, scorer, captain, stranger, leagueA, leagueB] = Array.from({ length: 6 }, newId);

const guarded = express();
guarded.get(
  '/:tournamentId',
  requireAuth(tokens),
  requireTournamentRole(ROLE.ORGANIZER, ROLE.SCORER),
  (req, res) => res.json({ ok: true }),
);
guarded.use(errorHandler);

const as = async (userId, app, path) =>
  request(app).get(path).set('Authorization', `Bearer ${await tokens.signAccessToken(userId)}`);

beforeAll(() =>
  Membership.create([
    { tournamentId: leagueA, userId: organizer, role: ROLE.ORGANIZER },
    { tournamentId: leagueB, userId: organizer, role: ROLE.PLAYER },
    { tournamentId: leagueA, userId: scorer, role: ROLE.SCORER },
    { tournamentId: leagueA, userId: captain, role: ROLE.CAPTAIN },
    { tournamentId: leagueA, userId: captain, role: ROLE.PLAYER },
  ]),
);

describe('requireTournamentRole', () => {
  it.each([
    ['organizer', organizer, leagueA, 200],
    ['scorer', scorer, leagueA, 200],
    ['captain, whose role is not allowed', captain, leagueA, 403],
    ['someone with no role', stranger, leagueA, 403],
    ['organizer of a different tournament', organizer, leagueB, 403],
    ['anyone using a malformed id', organizer, 'not-an-id', 403],
  ])('%s', async (who, userId, tournamentId, status) => {
    expect((await as(userId, guarded, `/${tournamentId}`)).status).toBe(status);
  });

  it('asks visitors to sign in', async () => {
    expect((await request(guarded).get(`/${leagueA}`)).status).toBe(401);
  });
});

describe('GET /api/tournaments/my-roles', () => {
  const app = createApp({ env, getDatabaseState: () => 'connected' });

  it.each([
    [organizer, { organising: 1, scoring: 0, playing: 1 }],
    [scorer, { organising: 0, scoring: 1, playing: 0 }],
    [captain, { organising: 0, scoring: 0, playing: 1 }],
    [stranger, { organising: 0, scoring: 0, playing: 0 }],
  ])('counts tournaments for %s', async (userId, roles) => {
    expect((await as(userId, app, '/api/tournaments/my-roles')).body.roles).toEqual(roles);
  });
});
