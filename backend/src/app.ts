import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { AuthController } from './controllers/authController.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { SqliteUserRepository } from './repositories/sqliteUserRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { AuthService, type AuthConfig } from './services/authService.js';

/**
 * Assembles the Express application with injected dependencies.
 */
export function createApp(db: DatabaseSync, authConfig: AuthConfig): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  const userRepository = new SqliteUserRepository(db);
  const authService = new AuthService(userRepository, authConfig);
  const authController = new AuthController(authService);
  const authenticate = createAuthMiddleware(authService);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController));

  // Protected events route (placeholder until Events TDD cycle)
  app.get('/api/events', authenticate, (_req, res) => {
    res.json({ events: [] });
  });

  app.use(errorHandler);

  return app;
}
