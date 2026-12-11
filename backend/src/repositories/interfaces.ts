import type { Event, User, UserRole } from '../domain/entities.js';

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

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
  updatedAt: string;
}

export interface EventSearchFilters {
  name?: string;
  q?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

/**
 * Abstraction for event persistence.
 */
export interface IEventRepository {
  findById(id: number): Event | null;
  findByEventCode(eventCode: string): Event | null;
  findAll(nowIso: string, includePast?: boolean): Event[];
  search(filters: EventSearchFilters, nowIso: string): Event[];
  create(input: CreateEventInput): Event;
  update(id: number, input: UpdateEventInput): Event | null;
  delete(id: number): boolean;
  addSeats(id: number, seats: number, updatedAt: string): Event | null;
}
