import type { User, UserRole } from '../domain/entities.js';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

/**
 * Abstraction for user persistence (Dependency Inversion Principle).
 */
export interface IUserRepository {
  findByEmail(email: string): User | null;
  findById(id: number): User | null;
  create(input: CreateUserInput): User;
}
