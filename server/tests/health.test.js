import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { healthSchema } from '@cricket/shared';
import { createApp } from '../src/app.js';

const appWith = (state) => createApp({ getDatabaseState: () => state });

describe('GET /api/health', () => {
  it('returns 200 when the database is connected', async () => {
    const res = await request(appWith('connected')).get('/api/health');
    expect(res.status).toBe(200);
    expect(healthSchema.parse(res.body).status).toBe('ok');
  });

  it.each(['connecting', 'disconnected'])('returns 503 when the database is %s', async (state) => {
    const res = await request(appWith(state)).get('/api/health');
    expect(res.status).toBe(503);
    expect(healthSchema.parse(res.body)).toMatchObject({ status: 'degraded', database: state });
  });
});

describe('error responses', () => {
  it('returns JSON for unknown routes', async () => {
    const res = await request(appWith('connected')).get('/api/missing');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(appWith('connected'))
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
  });
});
