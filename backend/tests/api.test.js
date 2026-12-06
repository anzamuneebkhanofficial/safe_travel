import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('API integration', () => {
  it('GET /api/v1/countries/PK returns Pakistan config', async () => {
    const res = await request(app).get('/api/v1/countries/PK');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.code).toBe('PK');
    expect(res.body.data.emergencyNumbers.length).toBeGreaterThanOrEqual(4);
  });

  it('POST /api/v1/routes rejects invalid input with 400 INVALID_INPUT', async () => {
    const res = await request(app).post('/api/v1/routes').send({ origin: {} });
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });

  it('GET /api/v1/admin/reports returns 401 UNAUTHORIZED without session cookie', async () => {
    const res = await request(app).get('/api/v1/admin/reports');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/v1/unknown returns 404 NOT_FOUND', async () => {
    const res = await request(app).get('/api/v1/unknown-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
