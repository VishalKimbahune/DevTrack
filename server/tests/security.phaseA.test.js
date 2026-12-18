const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { ProjectDocument } = require('../src/models/ProjectDocument.model');
const { resetAllRateLimiters } = require('../src/middleware/rateLimit');
const { sanitizeFilenameForHeader } = require('../src/utils/filename');
const { validateRequiredEnv } = require('../src/config/env');

let mongoServer;
let app;

beforeAll(async () => {
  process.env.JWT_SECRET = 'phase-a-security-test-secret';
  process.env.JWT_EXPIRES_IN = '1h';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

beforeEach(async () => {
  resetAllRateLimiters();
  delete process.env.AUTH_RATE_LIMIT_MAX;
  delete process.env.AUTH_RATE_LIMIT_WINDOW_MS;
  delete process.env.LOGIN_MAX_FAILED_ATTEMPTS;
  delete process.env.LOGIN_LOCKOUT_MS;
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    ProjectDocument.deleteMany({}),
  ]);
});

afterAll(async () => {
  resetAllRateLimiters();
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Security Phase A — Immediate Security Fixes', () => {
  test('enforces IP-based rate limiting on login, register, and activate endpoints', async () => {
    process.env.AUTH_RATE_LIMIT_MAX = '2';
    process.env.AUTH_RATE_LIMIT_WINDOW_MS = '60000';

    const login1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@devtrack.test', password: 'wrong' });
    const login2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@devtrack.test', password: 'wrong' });
    const login3 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@devtrack.test', password: 'wrong' });

    expect(login1.statusCode).toBe(401);
    expect(login2.statusCode).toBe(401);
    expect(login3.statusCode).toBe(429);
    expect(login3.body.error.code).toBe('RATE_LIMITED');
    expect(login3.headers['retry-after']).toBeDefined();

    const reg1 = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User One', email: 'u1@devtrack.test', password: 'Password123!' });
    const reg2 = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User Two', email: 'u2@devtrack.test', password: 'Password123!' });
    const reg3 = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User Three', email: 'u3@devtrack.test', password: 'Password123!' });

    expect(reg1.statusCode).toBe(201);
    expect(reg2.statusCode).toBe(201);
    expect(reg3.statusCode).toBe(429);
    expect(reg3.body.error.code).toBe('RATE_LIMITED');

    const act1 = await request(app)
      .post('/api/auth/activate')
      .send({ token: 'invalid-token-12345', password: 'Password123!' });
    const act2 = await request(app)
      .post('/api/auth/activate')
      .send({ token: 'invalid-token-12345', password: 'Password123!' });
    const act3 = await request(app)
      .post('/api/auth/activate')
      .send({ token: 'invalid-token-12345', password: 'Password123!' });

    expect(act1.statusCode).toBe(400);
    expect(act2.statusCode).toBe(400);
    expect(act3.statusCode).toBe(429);
    expect(act3.body.error.code).toBe('RATE_LIMITED');
  });

  test('throttles repeated failed logins per account and resets counter on success', async () => {
    process.env.LOGIN_MAX_FAILED_ATTEMPTS = '3';
    process.env.LOGIN_LOCKOUT_MS = '60000';
    process.env.AUTH_RATE_LIMIT_MAX = '20';

    await User.create({
      name: 'Ada Lovelace',
      email: 'ada@devtrack.test',
      password: 'CorrectPassword123!',
      role: 'EMPLOYEE',
      accountStatus: 'active',
      employmentStatus: 'active',
    });

    const fail1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'WrongPassword1!' });
    const fail2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'WrongPassword2!' });
    expect(fail1.statusCode).toBe(401);
    expect(fail2.statusCode).toBe(401);

    // Successful login before lockout resets counter
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'CorrectPassword123!' });
    expect(ok.statusCode).toBe(200);

    const storedAfterReset = await User.findOne({ email: 'ada@devtrack.test' }).select(
      '+failedLoginAttempts +lockUntil'
    );
    expect(storedAfterReset.failedLoginAttempts).toBe(0);
    expect(storedAfterReset.lockUntil).toBeNull();

    // Now trigger lockout after 3 consecutive wrong passwords
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'WrongPassword1!' });
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'WrongPassword2!' });
    const fail3 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'WrongPassword3!' });

    expect(fail3.statusCode).toBe(429);
    expect(fail3.body.error.code).toBe('ACCOUNT_LOCKED');

    // Even valid password is blocked while locked
    const whileLocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@devtrack.test', password: 'CorrectPassword123!' });
    expect(whileLocked.statusCode).toBe(429);
    expect(whileLocked.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  test('prevents account-state enumeration before verifying credentials', async () => {
    await User.create({
      name: 'Invited User',
      email: 'invited@devtrack.test',
      password: null,
      role: 'EMPLOYEE',
      accountStatus: 'invited',
      employmentStatus: 'active',
    });

    await User.create({
      name: 'Inactive User',
      email: 'inactive@devtrack.test',
      password: 'InactivePassword123!',
      role: 'EMPLOYEE',
      accountStatus: 'inactive',
      employmentStatus: 'inactive',
    });

    const missingRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'missing@devtrack.test', password: 'WrongPassword1!' });
    const invitedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'invited@devtrack.test', password: 'WrongPassword1!' });
    const inactiveWrongPw = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@devtrack.test', password: 'WrongPassword1!' });

    expect(missingRes.statusCode).toBe(401);
    expect(missingRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(invitedRes.statusCode).toBe(401);
    expect(invitedRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(inactiveWrongPw.statusCode).toBe(401);
    expect(inactiveWrongPw.body.error.code).toBe('INVALID_CREDENTIALS');

    // Legitimate inactive user who proves credentials still receives clear 403 ACCOUNT_INACTIVE
    const inactiveRightPw = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@devtrack.test', password: 'InactivePassword123!' });
    expect(inactiveRightPw.statusCode).toBe(403);
    expect(inactiveRightPw.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  test('rejects invalid projectId and unauthorized uploads before Multer buffers the file', async () => {
    const owner = await User.create({
      name: 'Owner',
      email: 'owner@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });
    const outsider = await User.create({
      name: 'Outsider',
      email: 'outsider@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    const project = await Project.create({
      name: 'Private Project',
      owner: owner._id,
      members: [],
    });

    const outsiderLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'outsider@devtrack.test', password: 'Password123!' });
    const outsiderToken = outsiderLogin.body.data.token;

    // Invalid projectId returns 400 before Multer runs
    const samplePdf = Buffer.from('%PDF-1.4\nhello');
    const invalidIdRes = await request(app)
      .post('/api/projects/not-a-valid-id/documents')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .field('name', 'Attempt')
      .attach('file', samplePdf, { filename: 'sample.pdf', contentType: 'application/pdf' });
    expect(invalidIdRes.statusCode).toBe(400);
    expect(invalidIdRes.body.error.code).toBe('VALIDATION_ERROR');

    // Unauthorized outsider returns 403 before Multer / file validation runs (NOT 400 INVALID_FILE_TYPE)
    const forbiddenRes = await request(app)
      .post(`/api/projects/${project._id}/documents`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .field('name', 'Attempt')
      .attach('file', Buffer.from('MZfakeexe'), {
        filename: 'payload.exe',
        contentType: 'application/x-msdownload',
      });
    expect(forbiddenRes.statusCode).toBe(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

    expect(outsider._id).toBeDefined();
  });

  test('sanitizes CRLF, null bytes, quotes, and path components from Content-Disposition filenames', () => {
    expect(sanitizeFilenameForHeader('report\r\nX-Injected: evil.pdf')).toBe(
      'reportX-Injected: evil.pdf'
    );
    expect(sanitizeFilenameForHeader('../../secret/"bad\\name\0.pdf')).toBe('name.pdf');
    expect(sanitizeFilenameForHeader('\r\n"\0')).toBe('document');
    expect(sanitizeFilenameForHeader('Q4 Sprint Plan.pdf')).toBe('Q4 Sprint Plan.pdf');
  });

  test('enforces production-safe CORS origins and fails startup without frontend origin', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevClientUrl = process.env.CLIENT_URL;
    const prevClientOrigin = process.env.CLIENT_ORIGIN;

    try {
      // Missing origin in production fails startup validation
      process.env.NODE_ENV = 'production';
      delete process.env.CLIENT_URL;
      delete process.env.CLIENT_ORIGIN;
      expect(() => validateRequiredEnv()).toThrow(/CLIENT_URL/);

      // Development allows both 5173 and 5174
      process.env.NODE_ENV = 'development';
      const devApp = createApp();
      const dev5173 = await request(devApp)
        .get('/api/health')
        .set('Origin', 'http://localhost:5173');
      const dev5174 = await request(devApp)
        .get('/api/health')
        .set('Origin', 'http://localhost:5174');
      expect(dev5173.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(dev5174.headers['access-control-allow-origin']).toBe('http://localhost:5174');

      // Production honors explicit allowlist, rejects wildcard and disallowed origins, allows missing Origin
      process.env.NODE_ENV = 'production';
      process.env.CLIENT_URL = 'https://devtrack.vercel.app, *';
      const prodApp = createApp();

      const allowed = await request(prodApp)
        .get('/api/health')
        .set('Origin', 'https://devtrack.vercel.app');
      const disallowed = await request(prodApp)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      const localhostInProd = await request(prodApp)
        .get('/api/health')
        .set('Origin', 'http://localhost:5174');
      const noOrigin = await request(prodApp).get('/api/health');

      expect(allowed.headers['access-control-allow-origin']).toBe('https://devtrack.vercel.app');
      expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();
      expect(localhostInProd.headers['access-control-allow-origin']).toBeUndefined();
      expect(noOrigin.statusCode).toBe(200);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevClientUrl !== undefined) process.env.CLIENT_URL = prevClientUrl;
      else delete process.env.CLIENT_URL;
      if (prevClientOrigin !== undefined) process.env.CLIENT_ORIGIN = prevClientOrigin;
      else delete process.env.CLIENT_ORIGIN;
    }
  });
});
