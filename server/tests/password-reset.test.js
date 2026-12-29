import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { PasswordReset } from '../src/modules/auth/password-reset.model.js';
import { User } from '../src/modules/auth/user.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();
const sendMail = vi.fn(async () => {});
const newApp = (options) => createApp({ env: parseEnv({ APP_URL: 'https://cricket.example/' }), getDatabaseState: () => 'connected', sendMail, ...options });
const app = newApp();
const NEW = 'a better password';
let count = 0;

const post = (path, body, to = app) => request(to).post(`/api/auth/${path}`).send(body);
const forgot = (email) => post('forgot-password', { email });
const tokenIn = ({ text }) => text.match(/https:\/\/cricket\.example\/reset-password#([\w-]{43})/)[1];
async function mailed() {
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalled(), 5000);
  return tokenIn(sendMail.mock.lastCall[0]);
}

let person;
let agent;
beforeEach(async () => {
  await PasswordReset.init();
  sendMail.mockReset().mockResolvedValue();
  person = { name: 'Asha Rao', email: `reset${(count += 1)}@example.com`, password: 'correct horse' };
  agent = request.agent(app);
  await agent.post('/api/auth/signup').send(person);
});

it('emails a link that sets a new password, once, and signs everyone else out', async () => {
  expect((await forgot(person.email.toUpperCase())).status).toBe(204);
  const token = await mailed();
  expect(sendMail.mock.lastCall[0].to).toBe(person.email);
  expect(JSON.stringify(await PasswordReset.find().lean())).not.toContain(token);

  const res = await post('reset-password', { token, password: NEW });
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ user: { email: person.email }, accessToken: expect.any(String) });
  expect((await agent.post('/api/auth/refresh')).body.user).toBeNull();
  expect((await post('login', { email: person.email, password: NEW })).status).toBe(200);
  expect((await post('login', { email: person.email, password: person.password })).status).toBe(401);
  expect((await post('reset-password', { token, password: NEW })).body.error.code).toBe('LINK_EXPIRED');
});

it('does not reveal who has an account', async () => {
  const [known, unknown] = [await forgot(person.email), await forgot('nobody@example.com')];
  expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
  await mailed();
  expect(sendMail).toHaveBeenCalledTimes(1);
});

it('sends one email at a time, and a later link replaces the first', async () => {
  await forgot(person.email);
  const first = await mailed();
  await forgot(person.email);
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(sendMail).toHaveBeenCalledTimes(1);

  await PasswordReset.updateMany({}, { sentAt: new Date(Date.now() - 3 * 60 * 1000) });
  await forgot(person.email);
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(2), 5000);
  expect((await post('reset-password', { token: first, password: NEW })).status).toBe(400);
  expect((await post('reset-password', { token: tokenIn(sendMail.mock.lastCall[0]), password: NEW })).status).toBe(200);
});

it('refuses an old link, a made-up one and a short password', async () => {
  await forgot(person.email);
  const token = await mailed();
  expect((await post('reset-password', { token, password: 'short' })).body.error.fields).toHaveProperty('password');
  expect((await post('reset-password', { token: 'made-up', password: NEW })).status).toBe(400);
  await PasswordReset.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  expect((await post('reset-password', { token, password: NEW })).status).toBe(400);
});

it('lets a Google account add a password', async () => {
  await User.updateOne({ email: person.email }, { $set: { googleId: `g${count}` }, $unset: { passwordHash: 1 } });
  await forgot(person.email);
  expect((await post('reset-password', { token: await mailed(), password: NEW })).status).toBe(200);
  expect((await post('login', { email: person.email, password: NEW })).status).toBe(200);
});

it('can be asked again when the email could not be sent', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  sendMail.mockRejectedValueOnce(new Error('mail server down'));
  await forgot(person.email);
  await vi.waitFor(() => expect(log).toHaveBeenCalled(), 5000);
  await forgot(person.email);
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(2), 5000);
  log.mockRestore();
});

it('is turned off when emails are not set up', async () => {
  const silent = newApp({ sendMail: null });
  expect((await post('forgot-password', { email: person.email }, silent)).status).toBe(503);
  expect((await request(silent).get('/api/auth/config')).body.canResetPassword).toBe(false);
  expect((await request(app).get('/api/auth/config')).body.canResetPassword).toBe(true);
});
