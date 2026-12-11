import type { NextFunction, Request, Response } from 'express';
import type { AuthTokenPayload } from '../domain/entities.js';
import { ForbiddenError, UnauthorizedError } from '../domain/errors.js';
import type { AuthService } from '../services/authService.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

/**
 * Extracts and verifies a Bearer JWT from the Authorization header.
 */
export function createAuthMiddleware(authService: AuthService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or invalid Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Missing authentication token'));
      return;
    }

    try {
      req.user = authService.verifyToken(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Restricts route access to users with the 'admin' role.
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (req.user.role !== 'admin') {
    next(new ForbiddenError('Admin privileges are required for this action'));
    return;
  }

  next();
}
