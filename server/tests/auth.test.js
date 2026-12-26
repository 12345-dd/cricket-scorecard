import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { hashPassword, verifyPassword } from '../src/modules/auth/password.js';
import { Session } from '../src/modules/auth/session.model.js';
import { createTokens } from '../src/modules/auth/tokens.js';
import { User } from '../src/modules/auth/user.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();

const newApp = (env = {}) =>
  createApp({ env: parseEnv(env), getDatabaseState: () => 'connected' });
const app = newApp();
const PASSWORD = 'correct horse';
let count = 0;
const newPerson = () => ({ name: 'Asha Rao', email: `asha${(count += 1)}@example.com`, password: PASSWORD });

async function signedUp() {
  const person = newPerson();
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/signup').send(person);
  return { agent, person, res, accessToken: res.body.accessToken };
}
const myTournaments = (token) =>
  request(app).get('/api/tournaments/mine').set('Authorization', `Bearer ${token}`);

describe.concurrent('signup', () => {
  it('creates an account, signs in, and never returns or stores the password', async () => {
    const { res, person } = await signedUp();
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: expect.any(String), name: person.name, email: person.email });
    expect((await myTournaments(res.body.accessToken)).status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/password|scrypt/i);
    const saved = await User.findOne({ email: person.email }).select('+passwordHash');
    expect(saved.passwordHash).toMatch(/^scrypt\$/);
  });

  it('uses a cookie that scripts cannot read, and HTTPS only in production', async () => {
    const { res } = await signedUp();
    const [cookie] = res.headers['set-cookie'];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).not.toMatch(/Secure/);

    const production = newApp({
      NODE_ENV: 'production', MONGODB_URI: 'mongodb://db/x', JWT_SECRET: 'x'.repeat(32),
    });
    const secure = await request(production).post('/api/auth/signup').send(newPerson());
    expect(secure.headers['set-cookie'][0]).toMatch(/Secure/);
  });

  it('rejects an email that is already used, ignoring case', async () => {
    const { person } = await signedUp();
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...person, email: ` ${person.email.toUpperCase()} ` });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'EMAIL_TAKEN', fields: { email: expect.any(String) } });
  });

  it('reports a problem for each field', async () => {
    const res = await request(app).post('/api/auth/signup').send({ name: '', email: 'x', password: 'short' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'password']);
  });

  it('does not let people give themselves extra fields', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...newPerson(), role: 'ORGANIZER' });
    expect(res.status).toBe(400);
  });
});

describe.concurrent('login', () => {
  it('accepts the right password', async () => {
    const { person } = await signedUp();
    const res = await request(app).post('/api/auth/login').send({ email: person.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(person.email);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { person } = await signedUp();
    const login = (email) => request(app).post('/api/auth/login').send({ email, password: 'wrong pass' });
    const [wrong, unknown] = await Promise.all([login(person.email), login('nobody@example.com')]);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('rejects database operators in place of text', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  it('blocks repeated failures for one email without affecting others', async () => {
    const limited = newApp();
    const login = (email) => request(limited).post('/api/auth/login').send({ email, password: 'wrong pass' });
    const failures = await Promise.all(Array.from({ length: 10 }, () => login('target@example.com')));
    expect(failures.map((res) => res.status)).toEqual(Array(10).fill(401));
    const blocked = await login('target@example.com');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_ATTEMPTS');
    expect((await login('other@example.com')).status).toBe(401);
  });
});

describe.concurrent('staying signed in', () => {
  it('gives a new access token for a valid session', async () => {
    const { agent, person } = await signedUp();
    const res = await agent.post('/api/auth/refresh');
    expect(res.body.user.email).toBe(person.email);
    expect((await myTournaments(res.body.accessToken)).status).toBe(200);
  });

  it('answers calmly for visitors and invalid cookies', async () => {
    const visitor = await request(app).post('/api/auth/refresh');
    expect(visitor.status).toBe(200);
    expect(visitor.body).toEqual({ user: null, accessToken: null });
    const forged = await request(app).post('/api/auth/refresh').set('Cookie', 'session=made-up');
    expect(forged.body.user).toBeNull();
    expect(forged.headers['set-cookie'][0]).toMatch(/session=;/);
  });

  it('stops working once the session has expired', async () => {
    const { agent, res } = await signedUp();
    await Session.updateMany({ userId: res.body.user.id }, { expiresAt: new Date(Date.now() - 1000) });
    expect((await agent.post('/api/auth/refresh')).body.user).toBeNull();
  });

  it('ends the session on logout, even if the cookie was copied', async () => {
    const { agent, res } = await signedUp();
    const [cookie] = res.headers['set-cookie'][0].split(';');
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    const copied = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(copied.body.user).toBeNull();
  });

  it('can sign out every device, but only your own', async () => {
    const [mine, other] = await Promise.all([signedUp(), signedUp()]);
    const phone = request.agent(app);
    await phone.post('/api/auth/login').send({ email: mine.person.email, password: PASSWORD });
    const res = await mine.agent.post('/api/auth/logout-all').set('Authorization', `Bearer ${mine.accessToken}`);
    expect(res.status).toBe(204);
    expect((await phone.post('/api/auth/refresh')).body.user).toBeNull();
    expect((await other.agent.post('/api/auth/refresh')).body.user).not.toBeNull();
  });
});

describe('access tokens', () => {
  it('rejects missing, malformed and forged tokens', async () => {
    expect((await request(app).get('/api/tournaments/mine')).status).toBe(401);
    expect((await myTournaments('nonsense')).status).toBe(401);
    const forged = await createTokens('another-secret-another-secret-123').signAccessToken('u1');
    expect((await myTournaments(forged)).status).toBe(401);
  });

  it('expires after 15 minutes', async () => {
    const tokens = createTokens('x'.repeat(32));
    const token = await tokens.signAccessToken('u1');
    expect(await tokens.verifyAccessToken(token)).toBe('u1');
    vi.useFakeTimers({ now: Date.now() + 16 * 60 * 1000, toFake: ['Date'] });
    try {
      expect(await tokens.verifyAccessToken(token)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

it('hashes the same password differently each time', async () => {
  const [a, b] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
  expect(a).not.toBe(b);
  expect(await verifyPassword(PASSWORD, a)).toBe(true);
  expect(await verifyPassword('something else', a)).toBe(false);
});
