import type { DatabaseSync } from 'node:sqlite';
import type { User, UserRole } from '../domain/entities.js';
import type { CreateUserInput, IUserRepository } from './interfaces.js';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
  };
}

/**
 * SQLite implementation of IUserRepository.
 */
export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByEmail(email: string): User | null {
    const stmt = this.db.prepare(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?'
    );
    const row = stmt.get(email) as UserRow | undefined;
    return row ? mapUserRow(row) : null;
  }

  findById(id: number): User | null {
    const stmt = this.db.prepare(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = ?'
    );
    const row = stmt.get(id) as UserRow | undefined;
    return row ? mapUserRow(row) : null;
  }

  create(input: CreateUserInput): User {
    const stmt = this.db.prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    const result = stmt.run(
      input.name,
      input.email,
      input.passwordHash,
      input.role,
      input.createdAt
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created user');
    }
    return created;
  }
}
