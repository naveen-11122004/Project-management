import { z } from 'zod';
import { AuthProvider, Role, UserStatus } from '@prisma/client';

/**
 * Prisma enums re-used as Zod enums so request validation and the database
 * always agree on the allowed values.
 */
export const roleSchema = z.enum(Object.values(Role) as [Role, ...Role[]]);
export const userStatusSchema = z.enum(Object.values(UserStatus) as [UserStatus, ...UserStatus[]]);
export const authProviderSchema = z.enum(Object.values(AuthProvider) as [AuthProvider, ...AuthProvider[]]);

/** Non-empty id: rejects blank values and path traversal style input. */
export const idSchema = z
  .string()
  .trim()
  .min(1, 'id is required')
  .max(64, 'id must be at most 64 characters')
  .regex(/^[A-Za-z0-9_-]+$/, 'id contains invalid characters');

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'email is required')
  .max(255, 'email must be at most 255 characters')
  .email('email must be a valid email address');
