import type { Request, Response } from 'express';
import { adminUserService } from '../services/adminUser.service';
import { sendCreated, sendNoContent, sendSuccess } from '../utils/response';
import { paramId, requireUser } from '../types/express';
import type {
  CreateUserBody,
  ListUsersQueryInput,
  UpdateUserBody,
} from '../schemas/adminUser.schema';
import type { UserStatus } from '@prisma/client';

/**
 * Admin User Administration controllers.
 * Every handler assumes `authenticate` + `requireAdmin` already ran; the
 * authenticated actor is passed into the service for the business rules.
 */

export async function listUsers(req: Request, res: Response): Promise<void> {
  const query = req.query as unknown as ListUsersQueryInput;
  const page = await adminUserService.list({
    q: query.q,
    role: query.role,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });

  sendSuccess(res, page.items, { meta: page.meta });
}

export async function getUser(req: Request, res: Response): Promise<void> {
  const user = await adminUserService.get(paramId(req));
  sendSuccess(res, user);
}

export async function createUser(req: Request, res: Response): Promise<void> {
  const body = req.body as CreateUserBody;
  const user = await adminUserService.create(body, requireUser(req));

  res.setHeader('Location', `/api/admin/users/${user.id}`);
  sendCreated(res, user);
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const body = req.body as UpdateUserBody;
  const user = await adminUserService.update(paramId(req), body, requireUser(req));
  sendSuccess(res, user);
}

export async function updateUserStatus(req: Request, res: Response): Promise<void> {
  const { status } = req.body as { status: UserStatus };
  const user = await adminUserService.updateStatus(paramId(req), status, requireUser(req));
  sendSuccess(res, user);
}

export async function resendInvitation(req: Request, res: Response): Promise<void> {
  const user = await adminUserService.resendInvitation(paramId(req), requireUser(req));
  sendSuccess(res, user);
}

export async function deleteUser(req: Request, res: Response): Promise<void> {
  await adminUserService.remove(paramId(req), requireUser(req));
  sendNoContent(res);
}
