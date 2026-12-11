import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { Event } from '../domain/entities.js';
import type {
  CreateEventInput,
  EventSearchFilters,
  IEventRepository,
  UpdateEventInput,
} from './interfaces.js';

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

const EVENT_COLUMNS = `
  id, event_code, name, venue, category, date_time,
  ticket_price, seats_available, created_at, updated_at
`;

/**
 * SQLite implementation of IEventRepository.
 */
export class SqliteEventRepository implements IEventRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: number): Event | null {
    const stmt = this.db.prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`);
    const row = stmt.get(id) as EventRow | undefined;
    return row ? mapEventRow(row) : null;
  }

  findByEventCode(eventCode: string): Event | null {
    const stmt = this.db.prepare(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE LOWER(event_code) = LOWER(?)`
    );
    const row = stmt.get(eventCode.trim()) as EventRow | undefined;
    return row ? mapEventRow(row) : null;
  }

  findAll(nowIso: string, includePast = false): Event[] {
    if (includePast) {
      const stmt = this.db.prepare(`SELECT ${EVENT_COLUMNS} FROM events ORDER BY date_time ASC`);
      return (stmt.all() as unknown as EventRow[]).map(mapEventRow);
    }

    const stmt = this.db.prepare(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE date_time > ? ORDER BY date_time ASC`
    );
    return (stmt.all(nowIso) as unknown as EventRow[]).map(mapEventRow);
  }

  search(filters: EventSearchFilters, nowIso: string): Event[] {
    const conditions: string[] = [];
    const params: SQLInputValue[] = [];

    if (!filters.includePast) {
      conditions.push('date_time > ?');
      params.push(nowIso);
    }

    if (filters.q) {
      const pattern = `%${filters.q.trim()}%`;
      conditions.push(
        '(LOWER(name) LIKE LOWER(?) OR LOWER(venue) LIKE LOWER(?) OR LOWER(event_code) LIKE LOWER(?))'
      );
      params.push(pattern, pattern, pattern);
    }

    if (filters.name) {
      conditions.push('LOWER(name) LIKE LOWER(?)');
      params.push(`%${filters.name.trim()}%`);
    }

    if (filters.venue) {
      conditions.push('LOWER(venue) LIKE LOWER(?)');
      params.push(`%${filters.venue.trim()}%`);
    }

    if (filters.category) {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(filters.category.trim());
    }

    if (filters.startDate) {
      conditions.push('date_time >= ?');
      params.push(filters.startDate);
    }

    if (filters.endDate) {
      conditions.push('date_time <= ?');
      params.push(filters.endDate);
    }

    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }

    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT ${EVENT_COLUMNS} FROM events ${whereClause} ORDER BY date_time ASC`;
    const stmt = this.db.prepare(sql);
    return (stmt.all(...params) as unknown as EventRow[]).map(mapEventRow);
  }

  create(input: CreateEventInput): Event {
    const stmt = this.db.prepare(
      `INSERT INTO events (
        event_code, name, venue, category, date_time,
        ticket_price, seats_available, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const result = stmt.run(
      input.eventCode,
      input.name,
      input.venue,
      input.category,
      input.dateTime,
      input.ticketPrice,
      input.seatsAvailable,
      input.createdAt,
      input.updatedAt
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created event');
    }
    return created;
  }

  update(id: number, input: UpdateEventInput): Event | null {
    const fieldMap: Array<[string, SQLInputValue | undefined]> = [
      ['event_code = ?', input.eventCode],
      ['name = ?', input.name],
      ['venue = ?', input.venue],
      ['category = ?', input.category],
      ['date_time = ?', input.dateTime],
      ['ticket_price = ?', input.ticketPrice],
      ['seats_available = ?', input.seatsAvailable],
      ['updated_at = ?', input.updatedAt],
    ];

    const assignments: string[] = [];
    const params: SQLInputValue[] = [];
    for (const [clause, value] of fieldMap) {
      if (value !== undefined) {
        assignments.push(clause);
        params.push(value);
      }
    }

    params.push(id);
    const stmt = this.db.prepare(
      `UPDATE events SET ${assignments.join(', ')} WHERE id = ?`
    );
    const result = stmt.run(...params);
    if (result.changes === 0) {
      return null;
    }

    return this.findById(id);
  }

  delete(id: number): boolean {
    const stmt = this.db.prepare('DELETE FROM events WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  addSeats(id: number, seats: number, updatedAt: string): Event | null {
    const stmt = this.db.prepare(
      `UPDATE events
       SET seats_available = seats_available + ?, updated_at = ?
       WHERE id = ?`
    );
    const result = stmt.run(seats, updatedAt, id);
    if (result.changes === 0) {
      return null;
    }
    return this.findById(id);
  }
}
