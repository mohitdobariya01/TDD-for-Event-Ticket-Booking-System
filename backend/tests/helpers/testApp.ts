import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase, initializeSchema } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';

export interface TestContext {
  app: Express;
  db: DatabaseSync;
  dbPath: string;
  cleanup: () => void;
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
