import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { AuthTokenPayload, PublicUser, User } from '../domain/entities.js';
import { ConflictError, UnauthorizedError } from '../domain/errors.js';
import type { IUserRepository } from '../repositories/interfaces.js';

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

const SALT_ROUNDS = 10;

function toPublicUser(user: User): PublicUser {
  const { passwordHash: _ignored, ...publicUser } = user;
  return publicUser;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Handles user registration, authentication, and JWT lifecycle.
 */
export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly config: AuthConfig
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = normalizeEmail(input.email);
    const existing = this.userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError(`A user with email "${normalizedEmail}" already exists`);
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    const createdUser = this.userRepository.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'user',
      createdAt: new Date().toISOString(),
    });

    const token = this.signToken(createdUser);
    return { user: toPublicUser(createdUser), token };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = normalizeEmail(input.email);
    const user = this.userRepository.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this.signToken(user);
    return { user: toPublicUser(user), token };
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as jwt.JwtPayload;
      if (
        typeof decoded.userId !== 'number' ||
        typeof decoded.email !== 'string' ||
        (decoded.role !== 'user' && decoded.role !== 'admin')
      ) {
        throw new UnauthorizedError('Invalid authentication token');
      }
      return {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }

  private signToken(user: User): string {
    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    return jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }
}
