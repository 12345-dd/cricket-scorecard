import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

describe('parseEnv', () => {
  it('treats empty fields as not set', () => {
    const empty = { PORT: '', MONGODB_URI: '', JWT_SECRET: '', APP_URL: '', SMTP_URL: '', MAIL_FROM: '', GOOGLE_CLIENT_ID: ' ', TRUST_PROXY: '' };
    expect(parseEnv(empty)).toEqual(parseEnv({}));
    expect(() => parseEnv({ ...empty, NODE_ENV: 'production', MONGODB_URI: 'mongodb://db/x' })).toThrow(/JWT_SECRET/);
  });

  it('uses local defaults in development', () => {
    expect(parseEnv({})).toMatchObject({ NODE_ENV: 'development', PORT: 4000 });
  });

  it('requires a database URI in production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production' })).toThrow(/MONGODB_URI/);
  });

  it('requires a long signing secret in production', () => {
    const env = { NODE_ENV: 'production', MONGODB_URI: 'mongodb://db/x' };
    expect(() => parseEnv(env)).toThrow(/JWT_SECRET/);
    expect(() => parseEnv({ ...env, JWT_SECRET: 'short' })).toThrow(/32 characters/);
    expect(parseEnv({ ...env, JWT_SECRET: 'x'.repeat(32) }).NODE_ENV).toBe('production');
  });

  it('rejects an invalid port', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow(/PORT/);
  });
});
