import type { NextFunction, Request, Response } from 'express';
import type { EventService } from '../services/eventService.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventSearchSchema,
  parseIdParam,
  parseWithSchema,
  updateEventSchema,
} from '../validators/schemas.js';

/**
 * HTTP controller for event listing, searching, and admin management.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  list = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const includePast = req.query.includePast === 'true';
      const events = this.eventService.listUpcomingEvents(includePast);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const filters = parseWithSchema(eventSearchSchema, req.query);
      const events = this.eventService.searchEvents(filters);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const payload = parseWithSchema(createEventSchema, req.body);
      const event = this.eventService.createEvent(payload);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  update = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = parseIdParam(String(req.params.id), 'event ID');
      const payload = parseWithSchema(updateEventSchema, req.body);
      const event = this.eventService.updateEvent(id, payload);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  delete = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = parseIdParam(String(req.params.id), 'event ID');
      this.eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  };

  addSeats = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = parseIdParam(String(req.params.id), 'event ID');
      const { seats } = parseWithSchema(addSeatsSchema, req.body);
      const event = this.eventService.addSeats(id, seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };
}
