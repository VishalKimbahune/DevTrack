const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_milestone_1';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');

describe('Auth API Integration Tests', () => {
  let mongoServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({});
    }
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  const validPayload = {
    name: 'Ada Lovelace',
    email: 'Ada@Example.com',
    password: 'Password123!',
  };

  describe('POST /api/auth/register', () => {
    test('registers a new user, hashes password, enforces EMPLOYEE default role, and hides password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...validPayload, role: 'MANAGER' });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          employeeId: expect.stringMatching(/^EMP-/),
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          role: 'EMPLOYEE',
        })
      );
      expect(res.body.data.user.password).toBeUndefined();

      const dbUser = await User.findOne({ email: 'ada@example.com' }).select('+password');
      expect(dbUser).not.toBeNull();
      expect(dbUser.password).not.toBe(validPayload.password);
      expect(dbUser.password.startsWith('$2')).toBe(true);
      await expect(dbUser.comparePassword(validPayload.password)).resolves.toBe(true);
    });

    test('rejects duplicate email registration with 409', async () => {
      await request(app).post('/api/auth/register').send(validPayload);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Another User',
          email: 'ada@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    test('rejects invalid registration input with 400 validation error', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await User.create({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'Password123!',
      });
    });

    test('authenticates valid credentials and returns JWT with safe user details', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'ADA@example.com',
        password: 'Password123!',
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          role: 'EMPLOYEE',
        })
      );
      expect(res.body.data.user.password).toBeUndefined();
    });

    test('returns identical 401 error for wrong password and unknown email', async () => {
      const wrongPasswordRes = await request(app).post('/api/auth/login').send({
        email: 'ada@example.com',
        password: 'WrongPassword!',
      });

      const unknownEmailRes = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'Password123!',
      });

      expect(wrongPasswordRes.statusCode).toBe(401);
      expect(unknownEmailRes.statusCode).toBe(401);
      expect(wrongPasswordRes.body.error).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
      expect(unknownEmailRes.body.error).toEqual(wrongPasswordRes.body.error);
    });
  });

  describe('GET /api/auth/me', () => {
    let user;
    let validToken;

    beforeEach(async () => {
      user = await User.create({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'Password123!',
      });

      validToken = jwt.sign(
        { sub: user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );
    });

    test('returns authenticated user details without password for valid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toEqual(
        expect.objectContaining({
          id: user._id.toString(),
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          role: 'EMPLOYEE',
        })
      );
      expect(res.body.data.user.password).toBeUndefined();
    });

    test('rejects request with missing JWT token', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTH_TOKEN_MISSING');
    });

    test('rejects request with invalid JWT token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.valid.jwt');

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    test('rejects request with expired JWT token', async () => {
      const expiredToken = jwt.sign(
        { sub: user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: -10 }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    });

    test('rejects valid token if user no longer exists in MongoDB', async () => {
      const orphanToken = jwt.sign(
        { sub: new mongoose.Types.ObjectId().toString(), role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${orphanToken}`);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });
  });
});
