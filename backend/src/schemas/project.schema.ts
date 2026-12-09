import { z } from 'zod';
import { ProjectStatus } from '@prisma/client';
import { idSchema } from './common.schema';

export const projectStatusSchema = z.enum(
  Object.values(ProjectStatus) as [ProjectStatus, ...ProjectStatus[]],
);

const nameField = z
  .string()
  .trim()
  .min(1, 'Project name is required')
  .max(150, 'Project name must be at most 150 characters');

const optionalKey = z
  .string()
  .trim()
  .min(2, 'Project key must be at least 2 characters')
  .max(12, 'Project key must be at most 12 characters')
  .optional();

const optionalCategory = z.string().trim().max(100).optional();
const optionalDescription = z.string().trim().max(2000).optional();
const optionalType = z.string().trim().max(60).optional();

export const createProjectSchema = z.object({
  body: z.object({
    id: z.string().trim().max(64).optional(),
    key: optionalKey,
    category: optionalCategory,
    piId: z.string().trim().nullable().optional(),
    name: nameField,
    description: optionalDescription,
    type: optionalType,
    status: projectStatusSchema.optional().default('PLANNING'),
    startDate: z.string().or(z.date()).optional(),
    targetDate: z.string().or(z.date()).optional(),
    projectManagerId: z.string().trim().min(1, 'Project Manager is required'),
    assistantPmId: z.string().trim().optional(),
    workflowId: z.string().trim().optional(),
    currentStageId: z.string().trim().optional(),
    teamIds: z.array(z.string().trim()).optional().default([]),
    fieldConfig: z.record(z.string(), z.any()).optional(),
    organizationId: z.string().trim().optional(),
  }),
});

export const updateProjectSchema = z.object({
  params: z.object({ id: idSchema }),
  body: z.object({
    key: optionalKey,
    category: optionalCategory,
    piId: z.string().trim().nullable().optional(),
    name: nameField.optional(),
    description: optionalDescription,
    type: optionalType,
    status: projectStatusSchema.optional(),
    startDate: z.string().or(z.date()).optional(),
    targetDate: z.string().or(z.date()).optional(),
    projectManagerId: z.string().trim().optional(),
    assistantPmId: z.string().trim().optional(),
    workflowId: z.string().trim().optional(),
    currentStageId: z.string().trim().optional(),
    teamIds: z.array(z.string().trim()).optional(),
    progress: z.number().min(0).max(100).optional(),
    fieldConfig: z.record(z.string(), z.any()).optional(),
  }),
});

export const listProjectsSchema = z.object({
  query: z.object({
    q: z.string().trim().optional(),
    status: projectStatusSchema.optional(),
    category: z.string().trim().optional(),
    piId: z.string().trim().optional(),
    projectManagerId: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  }),
});

export const projectIdParamSchema = z.object({
  params: z.object({ id: idSchema }),
});

export type CreateProjectBody = z.infer<typeof createProjectSchema>['body'];
export type UpdateProjectBody = z.infer<typeof updateProjectSchema>['body'];
export type ListProjectsQuery = z.infer<typeof listProjectsSchema>['query'];
