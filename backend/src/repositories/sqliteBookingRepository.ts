import type { DatabaseSync } from 'node:sqlite';
import type { Booking, BookingStatus, BookingWithEvent, Event } from '../domain/entities.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../domain/errors.js';
import type {
  CancelBookingResult,
  CreateBookingResult,
  IBookingRepository,
} from './interfaces.js';

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
}

interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string;
  event_ticket_price: number;
}

interface EventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

function mapBookingRow(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: row.total_price,
    bookedAt: row.booked_at,
    status: row.status,
  };
}

function mapEventRow(row: EventRow): Event {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: row.ticket_price,
    seatsAvailable: row.seats_available,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * SQLite implementation of IBookingRepository using atomic IMMEDIATE transactions
 * to guarantee seat inventory consistency.
 */
export class SqliteBookingRepository implements IBookingRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: number): Booking | null {
    const stmt = this.db.prepare(
      'SELECT id, user_id, event_id, tickets, total_price, booked_at, status FROM bookings WHERE id = ?'
    );
    const row = stmt.get(id) as BookingRow | undefined;
    return row ? mapBookingRow(row) : null;
  }

  findByUserIdWithEvents(userId: number): BookingWithEvent[] {
    const stmt = this.db.prepare(
      `SELECT
         b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.booked_at, b.status,
         e.event_code, e.name AS event_name, e.venue AS event_venue,
         e.category AS event_category, e.date_time AS event_date_time,
         e.ticket_price AS event_ticket_price
       FROM bookings b
       INNER JOIN events e ON e.id = b.event_id
       WHERE b.user_id = ?
       ORDER BY b.booked_at DESC, b.id DESC`
    );

    const rows = stmt.all(userId) as unknown as BookingWithEventRow[];
    return rows.map((row) => ({
      ...mapBookingRow(row),
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
        ticketPrice: row.event_ticket_price,
      },
    }));
  }

  createBookingAtomic(
    userId: number,
    eventId: number,
    tickets: number,
    nowIso: string
  ): CreateBookingResult {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const eventRow = this.db
        .prepare(
          `SELECT id, event_code, name, venue, category, date_time,
                  ticket_price, seats_available, created_at, updated_at
           FROM events WHERE id = ?`
        )
        .get(eventId) as EventRow | undefined;

      if (!eventRow) {
        throw new NotFoundError(`Event with ID ${eventId} not found`);
      }

      if (Date.parse(eventRow.date_time) <= Date.parse(nowIso)) {
        throw new ValidationError(
          'Cannot book tickets for an event that has already started or passed'
        );
      }

      if (eventRow.seats_available < tickets) {
        throw new ConflictError(
          `Not enough seats available: requested ${tickets}, only ${eventRow.seats_available} remaining`
        );
      }

      const updateResult = this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available - ?, updated_at = ?
           WHERE id = ? AND seats_available >= ?`
        )
        .run(tickets, nowIso, eventId, tickets);

      if (updateResult.changes === 0) {
        throw new ConflictError('Insufficient seats available for this event');
      }

      const totalPrice = roundCurrency(eventRow.ticket_price * tickets);
      const insertResult = this.db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, 'confirmed')`
        )
        .run(userId, eventId, tickets, totalPrice, nowIso);

      const booking = this.findById(Number(insertResult.lastInsertRowid));
      const updatedEventRow = this.db
        .prepare(
          `SELECT id, event_code, name, venue, category, date_time,
                  ticket_price, seats_available, created_at, updated_at
           FROM events WHERE id = ?`
        )
        .get(eventId) as EventRow | undefined;

      if (!booking || !updatedEventRow) {
        throw new Error('Failed to load created booking');
      }

      this.db.exec('COMMIT;');
      return { booking, event: mapEventRow(updatedEventRow) };
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }

  cancelBookingAtomic(
    bookingId: number,
    userId: number,
    nowIso: string
  ): CancelBookingResult {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const booking = this.findById(bookingId);
      if (!booking) {
        throw new NotFoundError(`Booking with ID ${bookingId} not found`);
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError('Booking is already cancelled');
      }

      const eventRow = this.db
        .prepare(
          `SELECT id, event_code, name, venue, category, date_time,
                  ticket_price, seats_available, created_at, updated_at
           FROM events WHERE id = ?`
        )
        .get(booking.eventId) as EventRow | undefined;

      if (!eventRow) {
        throw new NotFoundError(`Event with ID ${booking.eventId} not found`);
      }

      if (Date.parse(eventRow.date_time) <= Date.parse(nowIso)) {
        throw new ValidationError(
          'Cannot cancel a booking after the event has already started or passed'
        );
      }

      this.db
        .prepare(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`)
        .run(bookingId);

      this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available + ?, updated_at = ?
           WHERE id = ?`
        )
        .run(booking.tickets, nowIso, booking.eventId);

      const cancelledBooking = this.findById(bookingId);
      const updatedEventRow = this.db
        .prepare(
          `SELECT id, event_code, name, venue, category, date_time,
                  ticket_price, seats_available, created_at, updated_at
           FROM events WHERE id = ?`
        )
        .get(booking.eventId) as EventRow | undefined;

      if (!cancelledBooking || !updatedEventRow) {
        throw new Error('Failed to load cancelled booking');
      }

      this.db.exec('COMMIT;');
      return {
        booking: cancelledBooking,
        event: mapEventRow(updatedEventRow),
      };
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }
}
