import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createAdminSession,
  createTestContext,
  createUserSession,
  daysFromNow,
  type TestContext,
} from './helpers/testApp.js';

describe('Bookings API (/api/events/:id/book & /api/bookings/*)', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let upcomingEventId: number;
  let pastEventId: number;

  beforeEach(async () => {
    ctx = createTestContext();
    const admin = await createAdminSession(ctx);
    const user1 = await createUserSession(ctx, { email: 'alice@example.com' });
    const user2 = await createUserSession(ctx, { email: 'bob@example.com' });

    adminToken = admin.token;
    userToken = user1.token;
    otherUserToken = user2.token;

    const upcomingRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIVE-2027',
        name: 'Symphony Orchestra Live',
        venue: 'Philharmonic Hall',
        category: 'concert',
        dateTime: daysFromNow(7),
        ticketPrice: 49.99,
        seatsAvailable: 10,
      });
    upcomingEventId = upcomingRes.body.event.id;

    const pastRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'OLD-2025',
        name: 'Yesterday Comedy Show',
        venue: 'Downtown Club',
        category: 'theatre',
        dateTime: daysFromNow(-1),
        ticketPrice: 30,
        seatsAvailable: 20,
      });
    pastEventId = pastRes.body.event.id;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, stores totalPrice and confirmed status, and decreases seatsAvailable', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        id: expect.any(Number),
        eventId: upcomingEventId,
        tickets: 3,
        totalPrice: 149.97,
        status: 'confirmed',
        bookedAt: expect.any(String),
      });
      expect(res.body.event.seatsAvailable).toBe(7);

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      const updatedEvent = eventsRes.body.events.find(
        (e: { id: number }) => e.id === upcomingEventId
      );
      expect(updatedEvent.seatsAvailable).toBe(7);
    });

    it('preserves historical booking totalPrice even if event price later changes', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.totalPrice).toBe(99.98);

      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 100 });

      const myBookingsRes = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookingsRes.status).toBe(200);
      expect(myBookingsRes.body.bookings[0].totalPrice).toBe(99.98);
    });

    it('rejects ticket counts below 1 or non-integer values without changing seats', async () => {
      for (const invalidTickets of [0, -2, 1.5, 'two']) {
        const res = await request(ctx.app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: invalidTickets });

        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
      }

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(10);
    });

    it('rejects booking more tickets than seatsAvailable without changing seats', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 11 });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/seats/i);

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(10);
    });

    it('rejects booking a past event', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|already started/i);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(ctx.app)
        .post('/api/events/99999/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('lists only the authenticated user bookings with event metadata', async () => {
      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 4 });

      const res = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        tickets: 2,
        totalPrice: 99.98,
        status: 'confirmed',
        event: {
          id: upcomingEventId,
          eventCode: 'LIVE-2027',
          name: 'Symphony Orchestra Live',
          venue: 'Philharmonic Hall',
        },
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    let bookingId: number;

    beforeEach(async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      bookingId = bookRes.body.booking.id;
    });

    it('cancels a booking and returns its tickets to seatsAvailable', async () => {
      const res = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.booking.status).toBe('cancelled');
      expect(res.body.event.seatsAvailable).toBe(10);
    });

    it('prevents cancelling the same booking twice and does not double-return seats', async () => {
      await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const secondCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(10);
    });

    it('forbids another user (including admin) from cancelling someone else booking', async () => {
      const otherUserAttempt = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherUserAttempt.status).toBe(403);

      const adminAttempt = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminAttempt.status).toBe(403);
    });

    it('rejects cancellation once the event start time has passed', async () => {
      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: daysFromNow(-1) });

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|passed/i);
    });

    it('returns 404 when cancelling a non-existent booking', async () => {
      const res = await request(ctx.app)
        .post('/api/bookings/99999/cancel')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(404);
    });
  });
});
