import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './helpers/testApp.js';

describe('Authentication API (/api/auth)', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a JWT token without exposing passwordHash', async () => {
      const response = await request(ctx.app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'Alice@Example.com',
          password: 'Password123!',
        });

      expect(response.status).toBe(201);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toEqual({
        id: expect.any(Number),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
        createdAt: expect.any(String),
      });
      expect(response.body.user.passwordHash).toBeUndefined();
      expect(response.body.user.password).toBeUndefined();
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const duplicate = await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Password456!',
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toMatch(/already exists/i);
    });

    it('ignores role escalation attempts and assigns standard user role', async () => {
      const response = await request(ctx.app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('user');
    });

    it('rejects invalid registration payloads with 400 Bad Request', async () => {
      const response = await request(ctx.app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPassword1',
      });
    });

    it('logs in an existing user and returns a valid JWT token', async () => {
      const response = await request(ctx.app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'SecretPassword1',
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user.email).toBe('bob@example.com');
      expect(response.body.user.role).toBe('user');
      expect(response.body.user.passwordHash).toBeUndefined();
    });

    it('rejects incorrect password with 401 Unauthorized', async () => {
      const response = await request(ctx.app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toMatch(/invalid/i);
    });

    it('rejects unknown email with 401 Unauthorized', async () => {
      const response = await request(ctx.app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'SecretPassword1',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toMatch(/invalid/i);
    });

    it('rejects malformed login request with 400 Bad Request', async () => {
      const response = await request(ctx.app).post('/api/auth/login').send({
        email: 'bad-email',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('JWT Protection', () => {
    it('blocks unauthenticated access to protected routes', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('blocks invalid bearer tokens', async () => {
      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.token.value');
      expect(res.status).toBe(401);
    });

    it('allows authenticated access with a valid JWT token', async () => {
      const registerRes = await request(ctx.app).post('/api/auth/register').send({
        name: 'Valid User',
        email: 'valid@example.com',
        password: 'Password123!',
      });

      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${registerRes.body.token}`);
      expect(res.status).toBe(200);
    });
  });
});
