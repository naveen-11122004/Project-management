import type { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { userRepository } from '../repositories/user.repository';
import { accessRequestService } from '../services/accessRequest.service';
import { sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';
import { toUserResponse } from '../utils/mappers';
import type { IssueTokenInput } from '../schemas/auth.schema';

/**
 * POST /api/auth/admin-login
 * Secure username and password login exclusively for Administrators.
 */
export async function adminLogin(req: Request, res: Response): Promise<void> {
  const { username, email, password } = req.body || {};
  const identifier = (username || email || '').trim();
  if (!identifier || !password) {
    throw ApiError.badRequest('Username/email and password are required');
  }

  const result = await authService.adminLogin(identifier, password);
  sendSuccess(res, result);
}

/**
 * POST /api/auth/token
 * Integration point between the existing frontend login flow and the API.
 */
export async function issueToken(req: Request, res: Response): Promise<void> {
  const { username, email, password } = (req.body || {}) as IssueTokenInput & { username?: string };
  const identifier = (username || email || '').trim();
  if (!identifier || !password) {
    throw ApiError.badRequest('Username/email and password are required');
  }

  const result = await authService.issueToken(identifier, password);
  sendSuccess(res, result);
}

/**
 * POST /api/auth/microsoft
 * Verifies Microsoft Entra ID PKCE access token and logs user in.
 */
export async function loginWithMicrosoft(req: Request, res: Response): Promise<void> {
  const token = req.body?.accessToken || req.headers.authorization;
  if (!token) {
    throw ApiError.badRequest('accessToken is required');
  }
  const result = await authService.authenticateWithMicrosoft(token);
  sendSuccess(res, result);
}

/**
 * POST /api/auth/logout
 * Explicitly terminates the FlowExec session.
 */
export async function logout(req: Request, res: Response): Promise<void> {
  if (req.user?.id) {
    await authService.logout(req.user.id);
  }
  sendSuccess(res, { message: 'Logged out successfully' });
}

/**
 * GET /api/auth/me
 * Returns current authenticated user profile with approved module access.
 */
export async function getCurrentUser(req: Request, res: Response): Promise<void> {
  if (!req.user?.id) {
    throw ApiError.unauthorized('Authentication is required');
  }

  const user = await userRepository.findById(req.user.id);
  if (!user) {
    throw ApiError.unauthorized('User not found');
  }

  const approvedModules = await accessRequestService.getMyApprovedModules(user.id, user.role);
  sendSuccess(res, toUserResponse(user, approvedModules));
}
