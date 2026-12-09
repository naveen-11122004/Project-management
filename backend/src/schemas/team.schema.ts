import { z } from 'zod';
import { TeamMemberRole, TeamStatus } from '@prisma/client';
import { idSchema } from './common.schema';

export const teamStatusSchema = z.enum(
  Object.values(TeamStatus) as [TeamStatus, ...TeamStatus[]],
);

export const teamMemberRoleSchema = z.enum(
  Object.values(TeamMemberRole) as [TeamMemberRole, ...TeamMemberRole[]],
);

const nameField = z
  .string()
  .trim()
  .min(1, 'Team name is required')
  .max(120, 'Team name must be at most 120 characters');

const optionalDescription = z.string().trim().max(1000).optional();
const optionalColor = z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, 'Invalid color hex code').optional();

export const createTeamSchema = z.object({
  body: z.object({
    id: z.string().trim().max(64).optional(),
    name: nameField,
    description: optionalDescription,
    color: optionalColor,
    status: teamStatusSchema.optional().default('ACTIVE'),
    teamLeaderId: z.string().trim().optional(),
    projectManagerId: z.string().trim().optional(),
    assistantPmId: z.string().trim().optional(),
    memberIds: z.array(z.string().trim()).optional().default([]),
    organizationId: z.string().trim().optional(),
  }),
});

export const updateTeamSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    name: nameField.optional(),
    description: optionalDescription,
    color: optionalColor,
    status: teamStatusSchema.optional(),
    teamLeaderId: z.string().trim().optional().nullable(),
    projectManagerId: z.string().trim().optional().nullable(),
    assistantPmId: z.string().trim().optional().nullable(),
    memberIds: z.array(z.string().trim()).optional(),
  }),
});

export const listTeamsSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    status: teamStatusSchema.optional(),
    organizationId: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  }),
});

export const addTeamMemberSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    userId: idSchema,
    role: teamMemberRoleSchema.optional().default('MEMBER'),
  }),
});

export const removeTeamMemberSchema = z.object({
  params: z.object({
    id: idSchema,
    userId: idSchema,
  }),
});

export const teamIdParamSchema = z.object({
  params: z.object({ id: idSchema }),
});

export type CreateTeamBody = z.infer<typeof createTeamSchema>['body'];
export type UpdateTeamBody = z.infer<typeof updateTeamSchema>['body'];
export type ListTeamsQuery = z.infer<typeof listTeamsSchema>['query'];
export type AddTeamMemberBody = z.infer<typeof addTeamMemberSchema>['body'];
