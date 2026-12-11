import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';

export interface SeedOptions {
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

function futureDateIso(daysAhead: number, hourUtc = 18): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

/**
 * Seeds a default admin account, a demo user account, and initial upcoming events
 * when the database is empty so the app is ready to explore immediately.
 */
export async function seedInitialData(
  db: DatabaseSync,
  options: SeedOptions
): Promise<void> {
  const now = new Date().toISOString();
  const normalizedAdminEmail = options.adminEmail.trim().toLowerCase();

  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(normalizedAdminEmail);

  if (!existingAdmin) {
    const adminHash = await bcrypt.hash(options.adminPassword, 10);
    db.prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'admin', ?)`
    ).run(options.adminName, normalizedAdminEmail, adminHash, now);
  }

  const demoUserEmail = 'demo@eventhub.com';
  const existingDemoUser = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(demoUserEmail);

  if (!existingDemoUser) {
    const userHash = await bcrypt.hash('User@123', 10);
    db.prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'user', ?)`
    ).run('Demo Attendee', demoUserEmail, userHash, now);
  }

  const eventCountRow = db
    .prepare('SELECT COUNT(*) AS count FROM events')
    .get() as { count: number };

  if (eventCountRow.count === 0) {
    const sampleEvents = [
      {
        eventCode: 'CONC-2027-01',
        name: 'Midnight Synthwave Live',
        venue: 'Aurora Amphitheatre, Bengaluru',
        category: 'concert',
        dateTime: futureDateIso(5, 19),
        ticketPrice: 49.0,
        seatsAvailable: 140,
      },
      {
        eventCode: 'CONF-2027-02',
        name: 'AI & Craftsmanship Summit',
        venue: 'Convention Center Hall B, Pune',
        category: 'conference',
        dateTime: futureDateIso(11, 9),
        ticketPrice: 129.0,
        seatsAvailable: 250,
      },
      {
        eventCode: 'SPRT-2027-03',
        name: 'Premier T20 Night Clash',
        venue: 'Chinnaswamy Stadium, Bengaluru',
        category: 'sports',
        dateTime: futureDateIso(18, 19),
        ticketPrice: 75.0,
        seatsAvailable: 85,
      },
      {
        eventCode: 'THTR-2027-04',
        name: 'The Glass Orchestra',
        venue: 'Royal Opera House, Mumbai',
        category: 'theatre',
        dateTime: futureDateIso(24, 18),
        ticketPrice: 60.0,
        seatsAvailable: 0,
      },
      {
        eventCode: 'WORK-2027-05',
        name: 'Distributed Systems Deep Dive',
        venue: 'Tech Hub Auditorium, Hyderabad',
        category: 'conference',
        dateTime: futureDateIso(31, 10),
        ticketPrice: 95.0,
        seatsAvailable: 42,
      },
      {
        eventCode: 'CONC-2027-06',
        name: 'Acoustic Sessions Under Stars',
        venue: 'Baga Cliff Arena, Goa',
        category: 'concert',
        dateTime: futureDateIso(40, 20),
        ticketPrice: 55.0,
        seatsAvailable: 110,
      },
    ];

    const insertEvent = db.prepare(
      `INSERT INTO events (
        event_code, name, venue, category, date_time,
        ticket_price, seats_available, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const evt of sampleEvents) {
      insertEvent.run(
        evt.eventCode,
        evt.name,
        evt.venue,
        evt.category,
        evt.dateTime,
        evt.ticketPrice,
        evt.seatsAvailable,
        now,
        now
      );
    }
  }
}
