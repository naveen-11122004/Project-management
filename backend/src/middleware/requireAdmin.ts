import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/apiError';

/**
 * Admin authorization middleware. Runs after `authenticate`, and decides from
 * the database-backed role - never from a request parameter - whether the
 * caller may use the Admin API.
 *
 *   missing/invalid token  -> 401 (thrown earlier by `authenticate`)
 *   authenticated, non-admin -> 403
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(ApiError.unauthorized('Authentication is required to access this resource'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(ApiError.forbidden('Admin privileges are required to access this resource'));
    return;
  }

  next();
}
