import { Router, type RequestHandler } from 'express';
import type { EventController } from '../controllers/eventController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

export function createEventRouter(
  eventController: EventController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', eventController.list);
  router.get('/search', eventController.search);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.delete);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);

  return router;
}
