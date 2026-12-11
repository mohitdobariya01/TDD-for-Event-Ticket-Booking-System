import type { BookingWithEvent } from '../domain/entities.js';
import type {
  CancelBookingResult,
  CreateBookingResult,
  IBookingRepository,
} from '../repositories/interfaces.js';

/**
 * Coordinates ticket booking, user booking history retrieval, and cancellation workflows.
 */
export class BookingService {
  constructor(private readonly bookingRepository: IBookingRepository) {}

  bookTickets(userId: number, eventId: number, tickets: number): CreateBookingResult {
    return this.bookingRepository.createBookingAtomic(
      userId,
      eventId,
      tickets,
      new Date().toISOString()
    );
  }

  getMyBookings(userId: number): BookingWithEvent[] {
    return this.bookingRepository.findByUserIdWithEvents(userId);
  }

  cancelBooking(bookingId: number, userId: number): CancelBookingResult {
    return this.bookingRepository.cancelBookingAtomic(
      bookingId,
      userId,
      new Date().toISOString()
    );
  }
}
