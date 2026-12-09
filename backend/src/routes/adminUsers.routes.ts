import { Router } from 'express';
import {
  createUser,
  deleteUser,
  getUser,
  listUsers,
  resendInvitation,
  updateUser,
  updateUserStatus,
} from '../controllers/adminUser.controller';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { validate } from '../middleware/validate';
import {
  createUserSchema,
  getUserSchema,
  listUsersSchema,
  updateUserSchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from '../schemas/adminUser.schema';

export const adminUserRoutes = Router();

// All routes require authentication
adminUserRoutes.use(authenticate);

// Directory access: any authenticated user can list users and view user profiles
adminUserRoutes.get('/', validate(listUsersSchema), listUsers);
adminUserRoutes.get('/:id', validate(getUserSchema), getUser);

// Administration mutations require ADMIN role
adminUserRoutes.post('/', requireAdmin, validate(createUserSchema), createUser);
adminUserRoutes.put('/:id', requireAdmin, validate(updateUserSchema), updateUser);
adminUserRoutes.patch('/:id/status', requireAdmin, validate(updateUserStatusSchema), updateUserStatus);
adminUserRoutes.post('/:id/resend-invitation', requireAdmin, validate(userIdParamSchema), resendInvitation);
adminUserRoutes.delete('/:id', requireAdmin, validate(userIdParamSchema), deleteUser);
