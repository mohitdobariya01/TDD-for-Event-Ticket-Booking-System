import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createAdminSession,
  createTestContext,
  createUserSession,
  daysFromNow,
  type TestContext,
} from './helpers/testApp.js';

describe('Events API (/api/events)', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = createTestContext();
    const admin = await createAdminSession(ctx);
    const user = await createUserSession(ctx, { email: 'regular@example.com' });
    adminToken = admin.token;
    userToken = user.token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  const sampleEventPayload = () => ({
    eventCode: 'CONF-2027-01',
    name: 'Global Tech Summit',
    venue: 'Grand Convention Center',
    category: 'conference',
    dateTime: daysFromNow(10),
    ticketPrice: 149.99,
    seatsAvailable: 120,
  });

  describe('POST /api/events (Admin only)', () => {
    it('allows an admin to create a new event', async () => {
      const payload = sampleEventPayload();
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(Number),
        eventCode: payload.eventCode,
        name: payload.name,
        venue: payload.venue,
        category: payload.category,
        dateTime: payload.dateTime,
        ticketPrice: payload.ticketPrice,
        seatsAvailable: payload.seatsAvailable,
      });
    });

    it('forbids non-admin users from creating events', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(sampleEventPayload());

      expect(res.status).toBe(403);
    });

    it('rejects duplicate event codes with 409 Conflict', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEventPayload());

      const duplicate = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEventPayload(),
          eventCode: 'conf-2027-01',
          name: 'Another Summit',
        });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toMatch(/event code/i);
    });

    it('rejects negative ticket prices or invalid seat counts', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEventPayload(),
          ticketPrice: -10,
          seatsAvailable: -5,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events ordered chronologically', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PAST-01',
          name: 'Past Jazz Night',
          venue: 'Blue Note',
          category: 'concert',
          dateTime: daysFromNow(-2),
          ticketPrice: 50,
          seatsAvailable: 40,
        });

      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-02',
          name: 'Later Rock Concert',
          venue: 'City Arena',
          category: 'concert',
          dateTime: daysFromNow(15),
          ticketPrice: 80,
          seatsAvailable: 200,
        });

      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-01',
          name: 'Earlier Theatre Play',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: daysFromNow(3),
          ticketPrice: 65,
          seatsAvailable: 100,
        });

      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events[0].eventCode).toBe('FUT-01');
      expect(res.body.events[1].eventCode).toBe('FUT-02');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const events = [
        {
          eventCode: 'CONC-1',
          name: 'Indie Rock Night',
          venue: 'Skyline Hall',
          category: 'concert',
          dateTime: daysFromNow(5),
          ticketPrice: 45,
          seatsAvailable: 100,
        },
        {
          eventCode: 'CONF-1',
          name: 'AI Developers Conference',
          venue: 'Tech Hub',
          category: 'conference',
          dateTime: daysFromNow(12),
          ticketPrice: 250,
          seatsAvailable: 300,
        },
        {
          eventCode: 'SPRT-1',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: daysFromNow(25),
          ticketPrice: 120,
          seatsAvailable: 500,
        },
      ];

      for (const evt of events) {
        await request(ctx.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(evt);
      }
    });

    it('filters by name, venue, and category', async () => {
      const byCategory = await request(ctx.app)
        .get('/api/events/search?category=concert')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('CONC-1');

      const byVenue = await request(ctx.app)
        .get('/api/events/search?venue=stadium')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('SPRT-1');

      const byName = await request(ctx.app)
        .get('/api/events/search?name=developers')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('CONF-1');
    });

    it('filters by price range and date range', async () => {
      const byPrice = await request(ctx.app)
        .get('/api/events/search?minPrice=100&maxPrice=200')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('SPRT-1');

      const startDate = daysFromNow(4);
      const endDate = daysFromNow(14);
      const byDate = await request(ctx.app)
        .get(`/api/events/search?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONC-1',
        'CONF-1',
      ]);
    });

    it('rejects inverted price ranges with 400 Bad Request', async () => {
      const res = await request(ctx.app)
        .get('/api/events/search?minPrice=300&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id & POST /api/events/:id/add-seats', () => {
    let eventId: number;
    let secondEventId: number;

    beforeEach(async () => {
      const first = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEventPayload());
      eventId = first.body.event.id;

      const second = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEventPayload(),
          eventCode: 'CONF-2027-02',
          name: 'Cloud Expo',
        });
      secondEventId = second.body.event.id;
    });

    it('allows admin to update an event while keeping its own eventCode', async () => {
      const res = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CONF-2027-01',
          name: 'Global Tech Summit (Updated)',
          ticketPrice: 175,
        });

      expect(res.status).toBe(200);
      expect(res.body.event.name).toBe('Global Tech Summit (Updated)');
      expect(res.body.event.ticketPrice).toBe(175);
    });

    it('rejects updating an eventCode to one already used by another event', async () => {
      const res = await request(ctx.app)
        .put(`/api/events/${secondEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CONF-2027-01' });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);
    });

    it('forbids non-admin users from updating or deleting events', async () => {
      const putRes = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });
      expect(putRes.status).toBe(403);

      const delRes = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(delRes.status).toBe(403);
    });

    it('allows admin to delete an event and returns 404 for unknown event', async () => {
      const delRes = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const missingRes = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);
    });

    it('allows admin to add seats and rejects invalid seat amounts or non-admins', async () => {
      const userRes = await request(ctx.app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });
      expect(userRes.status).toBe(403);

      const badRes = await request(ctx.app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badRes.status).toBe(400);

      const okRes = await request(ctx.app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.seatsAvailable).toBe(170);
    });
  });
});
