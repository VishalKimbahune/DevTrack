const request = require('supertest');
const createApp = require('../src/app');

describe('API Foundation Smoke Tests', () => {
  const app = createApp();

  test('GET /api/health returns 200 and standardized success payload', async () => {
    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('DevTrack API is running');
    expect(res.body.data).toEqual(
      expect.objectContaining({
        status: 'ok',
        database: expect.any(String),
        uptime: expect.any(Number),
        timestamp: expect.any(String),
      })
    );
  });

  test('GET /api/non-existent returns 404 with standardized error envelope', async () => {
    const res = await request(app).get('/api/non-existent');

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found: GET /api/non-existent',
      },
    });
  });
});
