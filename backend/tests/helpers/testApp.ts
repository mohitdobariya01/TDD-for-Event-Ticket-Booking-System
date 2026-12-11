import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { createDatabase, initializeSchema } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';

export interface TestContext {
  app: Express;
  db: DatabaseSync;
  dbPath: string;
  cleanup: () => void;
}

export interface AuthSession {
  token: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: 'user' | 'admin';
  };
}

/**
 * Creates an isolated, file-backed SQLite database and Express app instance
 * for integration testing without using an in-memory database.
 */
export function createTestContext(): TestContext {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-ticket-booking-'));
  const dbPath = path.join(tempDir, 'test.sqlite');
  const db = createDatabase(dbPath);
  initializeSchema(db);

  const app = createApp(db, {
    jwtSecret: 'test-jwt-secret-key',
    jwtExpiresIn: '1h',
  });

  const cleanup = () => {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  };

  return { app, db, dbPath, cleanup };
}

/**
 * Registers and returns an authenticated standard user session.
 */
export async function createUserSession(
  ctx: TestContext,
  overrides: Partial<{ name: string; email: string; password: string }> = {}
): Promise<AuthSession> {
  const res = await request(ctx.app)
    .post('/api/auth/register')
    .send({
      name: overrides.name ?? 'Test User',
      email: overrides.email ?? `user-${Date.now()}-${Math.random()}@example.com`,
      password: overrides.password ?? 'Password123!',
    });
  return { token: res.body.token, user: res.body.user };
}

/**
 * Seeds and logs in an admin user directly via the database.
 */
export async function createAdminSession(
  ctx: TestContext,
  email = 'admin@example.com',
  password = 'AdminPassword123!'
): Promise<AuthSession> {
  const passwordHash = await bcrypt.hash(password, 4);
  ctx.db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'admin', ?)`
    )
    .run('Admin User', email.toLowerCase(), passwordHash, new Date().toISOString());

  const res = await request(ctx.app).post('/api/auth/login').send({ email, password });
  return { token: res.body.token, user: res.body.user };
}

/**
 * Returns an ISO timestamp offset by the given number of days from now.
 */
export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}
