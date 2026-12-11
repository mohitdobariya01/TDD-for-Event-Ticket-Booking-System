import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { AuthController } from './controllers/authController.js';
import { BookingController } from './controllers/bookingController.js';
import { EventController } from './controllers/eventController.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { SqliteBookingRepository } from './repositories/sqliteBookingRepository.js';
import { SqliteEventRepository } from './repositories/sqliteEventRepository.js';
import { SqliteUserRepository } from './repositories/sqliteUserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBookingRouter } from './routes/bookingRoutes.js';
import { createEventRouter } from './routes/eventRoutes.js';
import { AuthService, type AuthConfig } from './services/authService.js';
import { BookingService } from './services/bookingService.js';
import { EventService } from './services/eventService.js';

/**
 * Assembles the Express application with injected dependencies.
 */
export function createApp(db: DatabaseSync, authConfig: AuthConfig): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  const userRepository = new SqliteUserRepository(db);
  const eventRepository = new SqliteEventRepository(db);
  const bookingRepository = new SqliteBookingRepository(db);

  const authService = new AuthService(userRepository, authConfig);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(bookingRepository);

  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);
  const authenticate = createAuthMiddleware(authService);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, bookingController, authenticate));
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

  app.use(errorHandler);

  return app;
}
