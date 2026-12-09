import type { Role, UserStatus } from '@prisma/client';
import type { Request } from 'express';

/**
 * Identity resolved from a verified JWT and re-read from the database.
 * `role` here is ALWAYS the database value - it is never trusted from the
 * token payload or from anything the client sent in the request.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  organizationId: string;
  role: Role;
  status: UserStatus;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

export function requireUser(req: Request): AuthenticatedUser {
  if (!req.user) {
    throw new Error('Authenticated user is missing on the request');
  }
  return req.user;
}

/**
 * Reads a validated route parameter. Express types route params as
 * `string | string[]`, while the Zod validation guarantees a single string.
 */
export function paramId(req: Request, name = 'id'): string {
  const raw = req.params[name];
  if (Array.isArray(raw)) {
    return raw[0] ?? '';
  }
  return raw ?? '';
}
