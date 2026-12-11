import type { Event } from '../domain/entities.js';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';
import type {
  EventSearchFilters,
  IEventRepository,
} from '../repositories/interfaces.js';

export interface CreateEventDTO {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventDTO = Partial<CreateEventDTO>;

/**
 * Encapsulates business rules for event management, listing, search, and seat replenishment.
 */
export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  listUpcomingEvents(includePast = false): Event[] {
    return this.eventRepository.findAll(new Date().toISOString(), includePast);
  }

  searchEvents(filters: EventSearchFilters): Event[] {
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new ValidationError('Minimum price cannot exceed maximum price');
    }
    return this.eventRepository.search(filters, new Date().toISOString());
  }

  getEventById(id: number): Event {
    const event = this.eventRepository.findById(id);
    if (!event) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }
    return event;
  }

  createEvent(input: CreateEventDTO): Event {
    const existing = this.eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError(`An event with event code "${input.eventCode}" already exists`);
    }

    const now = new Date().toISOString();
    return this.eventRepository.create({
      eventCode: input.eventCode.trim(),
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category.trim().toLowerCase(),
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
      createdAt: now,
      updatedAt: now,
    });
  }

  updateEvent(id: number, input: UpdateEventDTO): Event {
    const existing = this.getEventById(id);

    if (input.eventCode !== undefined) {
      const codeOwner = this.eventRepository.findByEventCode(input.eventCode);
      if (codeOwner && codeOwner.id !== existing.id) {
        throw new ConflictError(
          `An event with event code "${input.eventCode}" already exists`
        );
      }
    }

    const updated = this.eventRepository.update(id, {
      eventCode: input.eventCode?.trim(),
      name: input.name?.trim(),
      venue: input.venue?.trim(),
      category: input.category?.trim().toLowerCase(),
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
      updatedAt: new Date().toISOString(),
    });

    if (!updated) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }
    return updated;
  }

  deleteEvent(id: number): void {
    const deleted = this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }
  }

  addSeats(id: number, seats: number): Event {
    const updated = this.eventRepository.addSeats(id, seats, new Date().toISOString());
    if (!updated) {
      throw new NotFoundError(`Event with ID ${id} not found`);
    }
    return updated;
  }
}
