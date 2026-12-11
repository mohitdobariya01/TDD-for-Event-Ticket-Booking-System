import type { NextFunction, Response } from 'express';
import { UnauthorizedError } from '../domain/errors.js';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import type { BookingService } from '../services/bookingService.js';
import {
  bookTicketsSchema,
  parseIdParam,
  parseWithSchema,
} from '../validators/schemas.js';

/**
 * HTTP controller for booking tickets, viewing personal bookings, and cancelling bookings.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const eventId = parseIdParam(String(req.params.id), 'event ID');
      const { tickets } = parseWithSchema(bookTicketsSchema, req.body);
      const result = this.bookingService.bookTickets(req.user.userId, eventId, tickets);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  listMine = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const bookings = this.bookingService.getMyBookings(req.user.userId);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancel = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const bookingId = parseIdParam(String(req.params.id), 'booking ID');
      const result = this.bookingService.cancelBooking(bookingId, req.user.userId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
