import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedInitialData } from '../src/config/seed.js';
import { createTestContext, type TestContext } from './helpers/testApp.js';

describe('Database Seeding & Health Check', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('responds with ok on /api/health', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('seeds admin, demo user, and upcoming events idempotently', async () => {
    const seedOpts = {
      adminName: 'System Admin',
      adminEmail: 'admin@eventhub.com',
      adminPassword: 'AdminPassword1!',
    };

    await seedInitialData(ctx.db, seedOpts);
    await seedInitialData(ctx.db, seedOpts);

    const adminLogin = await request(ctx.app).post('/api/auth/login').send({
      email: 'admin@eventhub.com',
      password: 'AdminPassword1!',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const eventsRes = await request(ctx.app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.events).toHaveLength(6);
  });
});
