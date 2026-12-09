import { z } from 'zod';
import { idSchema, roleSchema, userStatusSchema, emailSchema } from './common.schema';

const nameField = z
  .string()
  .trim()
  .min(1, 'name is required')
  .max(120, 'name must be at most 120 characters');

const employeeIdField = z
  .string()
  .trim()
  .min(1, 'employeeId is required')
  .max(32, 'employeeId must be at most 32 characters');

const optionalTeamId = z.string().trim().max(36, 'teamId must be at most 36 characters').nullable().optional();
const optionalJobTitle = z.string().trim().max(120, 'jobTitle must be at most 120 characters').nullable().optional();
const optionalOrganizationId = z.string().trim().max(36, 'organizationId must be at most 36 characters').nullable().optional();

/** POST /api/admin/users */
export const createUserSchema = z.object({
  body: z.object({
    name: nameField,
    email: emailSchema,
    employeeId: employeeIdField,
    role: roleSchema,
    teamId: optionalTeamId,
    jobTitle: optionalJobTitle,
    organizationId: optionalOrganizationId,
  }),
});

/** PUT /api/admin/users/:id - role is optional and keeps the current value when absent. */
export const updateUserSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    name: nameField,
    email: emailSchema,
    employeeId: employeeIdField,
    role: roleSchema.optional(),
    teamId: optionalTeamId,
    jobTitle: optionalJobTitle,
  }),
});

/** PATCH /api/admin/users/:id/status */
export const updateUserStatusSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    status: userStatusSchema,
  }),
});

export const getUserSchema = z.object({
  params: z.object({ id: idSchema }),
});

export const userIdParamSchema = z.object({
  params: z.object({ id: idSchema }),
});

/** GET /api/admin/users?q=&role=&status=&page=&limit= */
export const listUsersSchema = z.object({
  query: z.object({
    q: z.string().trim().max(200, 'q must be at most 200 characters').optional(),
    role: roleSchema.optional(),
    status: userStatusSchema.optional(),
    page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
    limit: z.coerce.number().int().min(1, 'limit must be at least 1').max(100, 'limit must be at most 100').default(20),
  }),
});

export type CreateUserBody = z.infer<typeof createUserSchema>['body'];
export type UpdateUserBody = z.infer<typeof updateUserSchema>['body'];
export type ListUsersQueryInput = z.infer<typeof listUsersSchema>['query'];
