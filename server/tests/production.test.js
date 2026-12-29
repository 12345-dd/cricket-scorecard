import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createMailer } from '../src/config/mailer.js';

const PRODUCTION = { NODE_ENV: 'production', MONGODB_URI: 'mongodb://db/x', JWT_SECRET: 'x'.repeat(32) };
const clientDirectory = mkdtempSync(join(tmpdir(), 'cricket-client-'));
mkdirSync(join(clientDirectory, 'assets'));
writeFileSync(join(clientDirectory, 'index.html'), '<!doctype html><title>App</title>');
writeFileSync(join(clientDirectory, 'sw.js'), '// worker');
writeFileSync(join(clientDirectory, 'assets', 'index-abc.js'), `// ${'code '.repeat(1000)}`);
afterAll(() => rmSync(clientDirectory, { recursive: true }));

const newApp = (env = {}) => createApp({ env: parseEnv({ ...PRODUCTION, ...env }), getDatabaseState: () => 'disconnected', clientDirectory });
const app = newApp();

describe('serving the app', () => {
  it('answers every page address with the app, even without the database', async () => {
    for (const path of ['/', '/live/abc123', '/overlay/abc?token=x']) {
      const res = await request(app).get(path);
      expect([res.status, res.text]).toEqual([200, '<!doctype html><title>App</title>']);
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('keeps files for good, but always checks for a new version of the app', async () => {
    const file = await request(app).get('/assets/index-abc.js');
    expect(file.headers['cache-control']).toMatch(/max-age=31536000, immutable/);
    expect(file.headers['content-encoding']).toMatch(/gzip|br/);
    expect((await request(app).get('/sw.js')).headers['cache-control']).toBe('no-cache');
  });

  it('never answers with a page where a file or the API was asked for', async () => {
    for (const path of ['/assets/old.js', '/missing.png', '/.env', '/api/nothing']) {
      expect((await request(app).get(path)).text).not.toContain('<title>');
    }
    expect([403, 404]).toContain((await request(app).get('/assets/../../package.json')).status);
  });

  it('says what to do when the app was not built', () => {
    expect(() => createApp({ env: parseEnv(PRODUCTION), getDatabaseState: () => 'connected', clientDirectory: join(clientDirectory, 'none') })).toThrow(/npm run build/);
  });
});

describe('protection', () => {
  it('sends the security headers with pages and answers', async () => {
    for (const path of ['/', '/api/health']) {
      const { headers } = await request(app).get(path);
      expect(headers['content-security-policy']).toMatch(/default-src 'self'.*frame-ancestors 'none'/);
      expect(headers).toMatchObject({ 'x-content-type-options': 'nosniff', 'strict-transport-security': expect.stringContaining('max-age') });
      expect(headers).not.toHaveProperty('x-powered-by');
    }
  });

  it('counts each visitor behind the proxy apart', async () => {
    const limited = newApp();
    const from = (address) => request(limited).get('/api/nothing').set('X-Forwarded-For', address);
    expect((await from('203.0.113.1')).headers.ratelimit).toMatch(/r=1499/);
    expect((await from('203.0.113.1')).headers.ratelimit).toMatch(/r=1498/);
    expect((await from('203.0.113.2')).headers.ratelimit).toMatch(/r=1499/);
  });
});

describe('settings', () => {
  const SMTP = { SMTP_URL: 'smtps://a:b@mail.example', MAIL_FROM: 'Cricket <a@mail.example>' };
  it('needs a sender, and a safe address for links', () => {
    expect(() => parseEnv({ ...PRODUCTION, SMTP_URL: SMTP.SMTP_URL, APP_URL: 'https://x.example' })).toThrow(/MAIL_FROM/);
    expect(() => parseEnv({ ...PRODUCTION, ...SMTP })).toThrow(/APP_URL/);
    expect(() => parseEnv({ ...PRODUCTION, ...SMTP, APP_URL: 'http://x.example' })).toThrow(/https/);
    expect(parseEnv({ ...PRODUCTION, ...SMTP, APP_URL: 'https://x.example/' })).toMatchObject({ APP_URL: 'https://x.example', TRUST_PROXY: 1 });
  });

  it('turns emails off in production until they are set up', () => {
    expect(createMailer(parseEnv(PRODUCTION))).toBeNull();
    expect(createMailer(parseEnv({}))).toBeTypeOf('function');
    expect(createMailer(parseEnv({ ...PRODUCTION, ...SMTP, APP_URL: 'https://x.example' }))).toBeTypeOf('function');
  });
});
