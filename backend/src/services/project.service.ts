import type { Project } from '@prisma/client';
import { prisma } from '../config/prisma';
import { projectRepository } from '../repositories/project.repository';
import { ApiError } from '../utils/apiError';
import { recordActivity } from './activity.service';
import type { AuthenticatedUser } from '../types/express';
import type {
  CreateProjectBody,
  ListProjectsQuery,
  UpdateProjectBody,
} from '../schemas/project.schema';

export const projectService = {
  async list(
    query: ListProjectsQuery,
    actor?: AuthenticatedUser,
  ): Promise<{ items: Project[]; meta: { total: number; page: number; limit: number; totalPages: number } }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const organizationId = actor?.organizationId || 'org-001';

    const { items, total } = await projectRepository.findMany({
      ...query,
      organizationId,
    });

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async get(id: string): Promise<Project> {
    const project = await projectRepository.findById(id);
    if (!project) {
      throw ApiError.notFound(`Project with id "${id}" not found`);
    }
    return project;
  },

  async create(body: CreateProjectBody, actor: AuthenticatedUser): Promise<Project> {
    const organizationId = body.organizationId || actor.organizationId || 'org-001';

    let id = body.id?.trim();
    if (!id) {
      const count = await projectRepository.count();
      id = `proj-${String(count + 1).padStart(3, '0')}`;
    }

    // Check if ID is unique
    const existingById = await projectRepository.findById(id);
    if (existingById) {
      id = `proj-${Date.now().toString(36)}`;
    }

    // Generate or format key
    let key = body.key?.trim().toUpperCase();
    if (!key) {
      key = (body.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'PROJ').toUpperCase();
    }

    const piId = body.piId?.trim() || null;
    const assignedPi = piId
      ? await prisma.programIncrement.findUnique({ where: { id: piId } })
      : null;
    if (piId && !assignedPi) {
      throw ApiError.notFound(`Program Increment "${piId}" not found`);
    }

    const startDate = body.startDate
      ? new Date(body.startDate)
      : (assignedPi?.startDate || new Date());
    const targetDate = body.targetDate
      ? new Date(body.targetDate)
      : (assignedPi?.endDate || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000));

    const project = await projectRepository.create({
      id,
      key,
      category: body.category || 'Software Development',
      organizationId,
      ...(piId ? { pi: { connect: { id: piId } } } : {}),
      name: body.name.trim(),
      description: body.description?.trim() || '',
      type: body.type || 'Web Application',
      status: body.status || 'PLANNING',
      startDate,
      targetDate,
      projectManagerId: body.projectManagerId,
      assistantPmId: body.assistantPmId,
      workflowId: body.workflowId,
      currentStageId: body.currentStageId,
      teamIds: body.teamIds || [],
      progress: 0,
      createdByAdminId: actor.id,
      fieldConfig: body.fieldConfig ?? undefined,
    });

    if (piId) {
      await prisma.projectPiAllocation.upsert({
        where: { projectId_piId: { projectId: project.id, piId } },
        create: {
          projectId: project.id,
          piId,
          status: 'ACTIVE',
        },
        update: {
          status: 'ACTIVE',
        },
      });
    }

    recordActivity(actor, {
      action: 'PROJECT_CREATED',
      entityType: 'project',
      entityId: project.id,
      entityTitle: project.name,
      metadata: { key: project.key || '', category: project.category || '' },
    });

    return project;
  },

  async update(id: string, body: UpdateProjectBody, actor: AuthenticatedUser): Promise<Project> {
    const existing = await projectRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Project with id "${id}" not found`);
    }

    const data: Record<string, any> = {};
    if (body.name !== undefined) data.name = body.name.trim();
    if (body.key !== undefined) data.key = body.key.trim().toUpperCase();
    if (body.category !== undefined) data.category = body.category.trim();
    if (body.description !== undefined) data.description = body.description.trim();
    if (body.type !== undefined) data.type = body.type.trim();
    if (body.status !== undefined) data.status = body.status;
    if (body.startDate !== undefined) data.startDate = new Date(body.startDate);
    if (body.targetDate !== undefined) data.targetDate = new Date(body.targetDate);
    if (body.projectManagerId !== undefined) data.projectManagerId = body.projectManagerId;
    if (body.assistantPmId !== undefined) data.assistantPmId = body.assistantPmId;
    if (body.workflowId !== undefined) data.workflowId = body.workflowId;
    if (body.currentStageId !== undefined) data.currentStageId = body.currentStageId;
    if (body.teamIds !== undefined) data.teamIds = body.teamIds;
    if (body.progress !== undefined) data.progress = body.progress;
    if (body.fieldConfig !== undefined) data.fieldConfig = body.fieldConfig;
    if (body.piId !== undefined) {
      data.pi = body.piId ? { connect: { id: body.piId } } : { disconnect: true };
    }

    const updated = await projectRepository.update(id, data);
    if (body.piId) {
      await prisma.projectPiAllocation.upsert({
        where: { projectId_piId: { projectId: updated.id, piId: body.piId } },
        create: {
          projectId: updated.id,
          piId: body.piId,
          status: 'ACTIVE',
        },
        update: {
          status: 'ACTIVE',
        },
      });
    }

    recordActivity(actor, {
      action: 'PROJECT_UPDATED',
      entityType: 'project',
      entityId: updated.id,
      entityTitle: updated.name,
    });

    return updated;
  },

  async delete(id: string, actor: AuthenticatedUser): Promise<void> {
    const existing = await projectRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Project with id "${id}" not found`);
    }

    await projectRepository.delete(id);

    recordActivity(actor, {
      action: 'PROJECT_DELETED',
      entityType: 'project',
      entityId: id,
      entityTitle: existing.name,
    });
  },

  async addMember(projectId: string, body: { userId: string; role?: string }, actor: AuthenticatedUser) {
    const project = await projectRepository.findById(projectId);
    if (!project) throw ApiError.notFound(`Project with id "${projectId}" not found`);
    const membership = await projectRepository.addMember(projectId, body.userId, body.role || 'MEMBER');
    recordActivity(actor, {
      action: 'PROJECT_MEMBER_ADDED',
      entityType: 'project',
      entityId: project.id,
      entityTitle: project.name,
      metadata: { targetUserId: body.userId, role: body.role || 'MEMBER' },
    });
    return membership;
  },

  async removeMember(projectId: string, userId: string, actor: AuthenticatedUser) {
    const project = await projectRepository.findById(projectId);
    if (!project) throw ApiError.notFound(`Project with id "${projectId}" not found`);
    await projectRepository.removeMember(projectId, userId);
    recordActivity(actor, {
      action: 'PROJECT_MEMBER_REMOVED',
      entityType: 'project',
      entityId: project.id,
      entityTitle: project.name,
      metadata: { targetUserId: userId },
    });
  },

  async listMembers(projectId: string) {
    const project = await projectRepository.findById(projectId);
    if (!project) throw ApiError.notFound(`Project with id "${projectId}" not found`);
    return projectRepository.listMembers(projectId);
  },
};
