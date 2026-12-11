import { z } from 'zod';
import { ValidationError } from '../domain/errors.js';

const isoDateTimeSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid date/time string',
  })
  .transform((val) => new Date(val).toISOString());

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters long').max(100),
  email: z.string().trim().email('A valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters long').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('A valid email address is required'),
  password: z.string().min(1, 'Password is required'),
});

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code must be at least 2 characters').max(50),
  name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(150),
  venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(150),
  category: z.string().trim().min(2, 'Category is required').max(60),
  dateTime: isoDateTimeSchema,
  ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z.coerce
    .number()
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(1, 'Must add at least 1 seat'),
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Ticket count must be a whole number' })
    .int('Ticket count must be a whole number')
    .min(1, 'Must book at least 1 ticket'),
});

const optionalDateBoundary = (endOfDay: boolean) =>
  z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return endOfDay ? `${val}T23:59:59.999Z` : `${val}T00:00:00.000Z`;
      }
      const parsed = Date.parse(val);
      if (Number.isNaN(parsed)) {
        throw new ValidationError(`Invalid date filter: "${val}"`);
      }
      return new Date(parsed).toISOString();
    });

const optionalNumberFilter = z
  .string()
  .trim()
  .optional()
  .transform((val): number | undefined => {
    if (!val) return undefined;
    const parsed = Number(val);
    if (Number.isNaN(parsed) || parsed < 0) {
      throw new ValidationError(`Invalid numeric filter: "${val}"`);
    }
    return parsed;
  });

const optionalBooleanFilter = z
  .string()
  .trim()
  .optional()
  .transform((val): boolean | undefined => (val === undefined ? undefined : val === 'true'));

export const eventSearchSchema = z.object({
  q: z.string().trim().optional(),
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: optionalDateBoundary(false),
  endDate: optionalDateBoundary(true),
  minPrice: optionalNumberFilter,
  maxPrice: optionalNumberFilter,
  includePast: optionalBooleanFilter,
});

/**
 * Parses a positive integer route ID parameter.
 */
export function parseIdParam(rawId: string, label = 'ID'): number {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new ValidationError(`Invalid ${label}: "${rawId}"`);
  }
  return parsed;
}

/**
 * Parses and validates unknown input against a Zod schema, throwing a ValidationError on failure.
 */
export function parseWithSchema<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  payload: unknown
): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const message = firstIssue
      ? `${firstIssue.path.length ? `${firstIssue.path.join('.')}: ` : ''}${firstIssue.message}`
      : 'Invalid request payload';
    throw new ValidationError(message);
  }
  return result.data;
}
