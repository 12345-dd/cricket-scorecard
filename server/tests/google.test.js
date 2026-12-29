import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { User } from '../src/modules/auth/user.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const CLIENT_ID = 'cricket.apps.googleusercontent.com';
const PASSWORD = 'correct horse';
let app, google, stranger;
let count = 0;

beforeAll(async () => {
  [google, stranger] = await Promise.all([generateKeyPair('RS256'), generateKeyPair('RS256')]);
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(google.publicKey)), kid: 'k1', alg: 'RS256' }] });
  app = createApp({
    env: parseEnv({ GOOGLE_CLIENT_ID: CLIENT_ID }),
    getDatabaseState: () => 'connected',
    googleKeys: keys,
  });
});

const newProfile = () => {
  count += 1;
  return { sub: `google-${count}`, email: `g${count}@example.com`, email_verified: true, name: 'Gita Rao' };
};
const credential = (claims, { key = google.privateKey, audience = CLIENT_ID, issuer = 'https://accounts.google.com', expires = '1h' } = {}) =>
  new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuedAt()
    .setAudience(audience).setIssuer(issuer).setExpirationTime(expires).sign(key);
const post = (path, body, target = app) => request(target).post(`/api/auth${path}`).send(body);
const continueWithGoogle = async (claims, options) => post('/google', { credential: await credential(claims, options) });

describe('continue with Google', () => {
  it('tries again when Google cannot be reached, then says so', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const token = await credential(newProfile());
    const appWith = (googleKeys) => createApp({ env: parseEnv({ GOOGLE_CLIENT_ID: CLIENT_ID }), getDatabaseState: () => 'connected', googleKeys });
    const down = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } });
    const flaky = vi.fn(async () => google.publicKey).mockRejectedValueOnce(down).mockRejectedValueOnce(down);
    expect((await post('/google', { credential: token }, appWith(flaky))).status).toBe(200);
    const dead = vi.fn().mockRejectedValue(down);
    const res = await post('/google', { credential: token }, appWith(dead));
    expect([res.status, res.body.error.code, dead.mock.calls.length]).toEqual([503, 'GOOGLE_UNREACHABLE', 3]);
    log.mockRestore();
  });

  it('creates an account the first time and reuses it after that', async () => {
    const profile = newProfile();
    const first = await continueWithGoogle(profile);
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ name: 'Gita Rao', email: profile.email });
    expect(first.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    const again = await continueWithGoogle({ ...profile, email: 'changed@example.com' });
    expect(again.body.user.id).toBe(first.body.user.id);
  });

  it('handles two first sign-ins at the same moment', async () => {
    const profile = newProfile();
    const results = await Promise.all([continueWithGoogle(profile), continueWithGoogle(profile)]);
    expect(results.map((res) => res.status)).toEqual([200, 200]);
    expect(await User.countDocuments({ email: profile.email })).toBe(1);
  });

  it('takes over an unproven password account with the same email', async () => {
    const profile = newProfile();
    const details = { name: 'Someone', email: profile.email, password: PASSWORD };
    const signup = await post('/signup', details);
    const [oldCookie] = signup.headers['set-cookie'][0].split(';');

    const res = await continueWithGoogle(profile);
    expect(res.body.user.id).toBe(signup.body.user.id);
    const old = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(old.body.user).toBeNull();
    const login = await post('/login', { email: profile.email, password: PASSWORD });
    expect(login.status).toBe(401);
    expect(login.body.error.code).toBe('USE_GOOGLE');
  });

  it.each([
    ['signed by someone else', {}, () => ({ key: stranger.privateKey })],
    ['meant for another app', {}, () => ({ audience: 'other-app' })],
    ['from another issuer', {}, () => ({ issuer: 'https://evil.example' })],
    ['that has expired', {}, () => ({ expires: '-1m' })],
    ['with an unverified email', { email_verified: false }, () => ({})],
  ])('rejects a token %s', async (reason, claims, options) => {
    const profile = { ...newProfile(), ...claims };
    expect((await continueWithGoogle(profile, options())).status).toBe(401);
    expect(await User.exists({ email: profile.email })).toBeNull();
  });

  it('rejects nonsense', async () => {
    expect((await post('/google', { credential: 'nonsense' })).status).toBe(401);
    expect((await post('/google', {})).status).toBe(400);
  });

  it('is off until a client ID is set', async () => {
    const off = createApp({ env: parseEnv({ GOOGLE_CLIENT_ID: '' }), getDatabaseState: () => 'connected' });
    expect((await request(off).get('/api/auth/config')).body).toMatchObject({ googleClientId: null });
    expect((await request(app).get('/api/auth/config')).body).toMatchObject({ googleClientId: CLIENT_ID });
    expect((await post('/google', { credential: await credential(newProfile()) }, off)).status).toBe(401);
  });
});
