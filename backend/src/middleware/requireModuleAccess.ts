import type { NextFunction, Request, Response } from 'express';
import { accessRequestRepository } from '../repositories/accessRequest.repository';
import { ApiError } from '../utils/apiError';

/**
 * Middleware that strictly verifies whether the authenticated caller
 * has approved access to the requested workspace module in PostgreSQL.
 * ADMIN role automatically has full system-wide access.
 */
export function requireModuleAccess(moduleKey: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user?.id) {
        throw ApiError.unauthorized('Authentication is required to access this workspace module.');
      }

      if (req.user.role === 'ADMIN') {
        return next();
      }

      if (req.user.status === 'INVITATION_PENDING') {
        throw ApiError.forbidden('Your account is pending workspace approval. Please submit an access request.');
      }

      const hasAccess = await accessRequestRepository.hasModuleAccess(req.user.id, moduleKey);
      if (!hasAccess) {
        throw ApiError.forbidden(`You do not have approved access to the ${moduleKey} module. Please submit an access request to an administrator.`);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

