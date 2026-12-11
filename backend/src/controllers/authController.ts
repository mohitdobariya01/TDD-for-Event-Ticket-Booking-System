import type { NextFunction, Request, Response } from 'express';
import type { AuthService } from '../services/authService.js';
import { loginSchema, parseWithSchema, registerSchema } from '../validators/schemas.js';

/**
 * HTTP controller for user registration and login.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const payload = parseWithSchema(registerSchema, req.body);
      const result = await this.authService.register(payload);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const payload = parseWithSchema(loginSchema, req.body);
      const result = await this.authService.login(payload);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
