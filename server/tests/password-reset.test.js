import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { PasswordCode } from '../src/modules/auth/password-reset.model.js';
import { User } from '../src/modules/auth/user.model.js';
import { useTestDatabase } from './database.js';

useTestDatabase();
const sendMail = vi.fn(async () => {});
const newApp = (options) => createApp({ env: parseEnv({}), getDatabaseState: () => 'connected', sendMail, ...options });
const NEW = 'a better password';
let count = 0;
let app;

const post = (path, body, to = app) => request(to).post(`/api/auth/${path}`).send(body);
const forgot = (email) => post('forgot-password', { email });
const codeIn = ({ text }) => text.match(/^\d{6}$/m)[0];
async function mailed(times = 1) {
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(times), 5000);
  return codeIn(sendMail.mock.lastCall[0]);
}
const other = (code) => String((Number(code) + 1) % 1e6).padStart(6, '0');
const aMinuteLater = () => PasswordCode.updateMany({}, { sentAt: new Date(Date.now() - 61_000) });
const settle = () => new Promise((resolve) => setTimeout(resolve, 600));

let person;
let agent;
beforeEach(async () => {
  await PasswordCode.init();
  sendMail.mockReset().mockResolvedValue();
  // New limits for each test.
  app = newApp();
  person = { name: 'Asha Rao', email: `reset${(count += 1)}@example.com`, password: 'correct horse' };
  agent = request.agent(app);
  await agent.post('/api/auth/signup').send(person);
});
const check = (code, email = person.email) => post('check-reset-code', { email, code });
const reset = (code, password = NEW) => post('reset-password', { email: person.email, code, password });

it('emails a code that sets a new password, once, and signs everyone else out', async () => {
  expect((await forgot(person.email.toUpperCase())).status).toBe(204);
  const code = await mailed();
  const mail = sendMail.mock.lastCall[0];
  expect(mail.to).toBe(person.email);
  expect(mail.subject).toContain(code);
  expect([...mail.html.matchAll(/>(\d)<\/td>/g)].map(([, digit]) => digit).join('')).toBe(code);
  // Names are written by whoever signed up, which may not be the owner of the email.
  expect(mail.html + mail.text).not.toContain(person.name);
  expect(Object.values((await PasswordCode.findOne().lean()))).not.toContain(code);

  expect((await check(code)).status).toBe(204);
  const res = await reset(code);
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ user: { email: person.email }, accessToken: expect.any(String) });
  expect((await agent.post('/api/auth/refresh')).body.user).toBeNull();
  expect((await post('login', { email: person.email, password: NEW })).status).toBe(200);
  expect((await post('login', { email: person.email, password: person.password })).status).toBe(401);
  expect((await reset(code)).body.error.code).toBe('WRONG_CODE');
});

it('does not reveal who has an account', async () => {
  const [known, unknown] = [await forgot(person.email), await forgot('nobody@example.com')];
  expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
  const code = await mailed();
  const [wrong, nobody] = [await check(other(code)), await check(code, 'nobody@example.com')];
  expect([nobody.status, nobody.body]).toEqual([wrong.status, wrong.body]);
  expect(sendMail).toHaveBeenCalledTimes(1);
});

it('stops after five wrong tries, even sent together, and right ones do not count', async () => {
  await forgot(person.email);
  const code = await mailed();
  for (let i = 0; i < 6; i += 1) expect((await check(code)).status).toBe(204);
  for (let i = 0; i < 4; i += 1) expect((await check(other(code))).status).toBe(400);
  expect((await check(code)).status).toBe(204);
  await Promise.all([check(other(code)), check(other(code)), check(other(code))]);
  expect((await check(code)).status).toBe(400);
  expect((await reset(code)).status).toBe(400);

  await aMinuteLater();
  await forgot(person.email);
  expect((await reset(await mailed(2))).status).toBe(200);
});

it('sends one code a minute, and a later code replaces the first', async () => {
  await forgot(person.email);
  const first = await mailed();
  await forgot(person.email);
  await settle();
  expect(sendMail).toHaveBeenCalledTimes(1);

  await aMinuteLater();
  await forgot(person.email);
  const second = await mailed(2);
  if (first !== second) expect((await reset(first)).status).toBe(400);
  expect((await reset(second)).status).toBe(200);
});

it('sends ten codes a day', async () => {
  await forgot(person.email);
  await mailed();
  await PasswordCode.updateMany({}, { sends: 10 });
  await aMinuteLater();
  await forgot(person.email);
  await settle();
  expect(sendMail).toHaveBeenCalledTimes(1);
  await PasswordCode.updateMany({}, { dayEnds: new Date(Date.now() - 1000) });
  await forgot(person.email);
  await mailed(2);
});

it('refuses an old code, a badly written one and a short password', async () => {
  await forgot(person.email);
  const code = await mailed();
  expect((await reset(code, 'short')).body.error.fields).toHaveProperty('password');
  expect((await check('12ab')).body.error.fields).toHaveProperty('code');
  await PasswordCode.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  expect((await check(code)).status).toBe(400);
  expect((await reset(code)).status).toBe(400);
});

it('lets a Google account add a password', async () => {
  await User.updateOne({ email: person.email }, { $set: { googleId: `g${count}` }, $unset: { passwordHash: 1 } });
  await forgot(person.email);
  expect((await reset(await mailed())).status).toBe(200);
  expect((await post('login', { email: person.email, password: NEW })).status).toBe(200);
});

it('can be asked again when the email could not be sent', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  sendMail.mockRejectedValueOnce(new Error('mail server down'));
  await forgot(person.email);
  await vi.waitFor(() => expect(log).toHaveBeenCalled(), 5000);
  await forgot(person.email);
  expect((await reset(await mailed(2))).status).toBe(200);
  log.mockRestore();
});

it('is turned off when emails are not set up', async () => {
  const silent = newApp({ sendMail: null });
  expect((await post('forgot-password', { email: person.email }, silent)).status).toBe(503);
  expect((await request(silent).get('/api/auth/config')).body.canResetPassword).toBe(false);
  expect((await request(app).get('/api/auth/config')).body.canResetPassword).toBe(true);
});
