import type { Team } from '@prisma/client';
import { teamRepository } from '../repositories/team.repository';
import { ApiError } from '../utils/apiError';
import { recordActivity } from './activity.service';
import type { AuthenticatedUser } from '../types/express';
import type {
  AddTeamMemberBody,
  CreateTeamBody,
  ListTeamsQuery,
  UpdateTeamBody,
} from '../schemas/team.schema';

export const teamService = {
  async list(
    query: ListTeamsQuery,
    actor?: AuthenticatedUser,
  ): Promise<{ items: Team[]; meta: { total: number; page: number; limit: number; totalPages: number } }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const organizationId = actor?.organizationId || 'org-001';

    const { items, total } = await teamRepository.findMany({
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

  async get(id: string): Promise<Team> {
    const team = await teamRepository.findById(id);
    if (!team) {
      throw ApiError.notFound(`Team with id "${id}" not found`);
    }
    return team;
  },

  async create(body: CreateTeamBody, actor: AuthenticatedUser): Promise<Team> {
    const organizationId = body.organizationId || actor.organizationId || 'org-001';

    let id = body.id?.trim();
    if (!id) {
      const count = await teamRepository.count();
      id = `team-${String(count + 1).padStart(3, '0')}`;
    }

    const existingById = await teamRepository.findById(id);
    if (existingById) {
      id = `team-${Date.now().toString(36)}`;
    }

    const team = await teamRepository.create({
      id,
      organizationId,
      name: body.name.trim(),
      description: body.description?.trim() || '',
      color: body.color || '#2563eb',
      status: body.status || 'ACTIVE',
      teamLeaderId: body.teamLeaderId,
      projectManagerId: body.projectManagerId,
      assistantPmId: body.assistantPmId,
      memberIds: body.memberIds || [],
    });

    // If initial members provided, also create memberships
    if (body.memberIds && body.memberIds.length > 0) {
      for (const memberId of body.memberIds) {
        await teamRepository.addMember(team.id, memberId, 'MEMBER');
      }
    }

    recordActivity(actor, {
      action: 'TEAM_CREATED',
      entityType: 'team',
      entityId: team.id,
      entityTitle: team.name,
    });

    return team;
  },

  async update(id: string, body: UpdateTeamBody, actor: AuthenticatedUser): Promise<Team> {
    const existing = await teamRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Team with id "${id}" not found`);
    }

    const data: Record<string, any> = {};
    if (body.name !== undefined) data.name = body.name.trim();
    if (body.description !== undefined) data.description = body.description.trim();
    if (body.color !== undefined) data.color = body.color;
    if (body.status !== undefined) data.status = body.status;
    if (body.teamLeaderId !== undefined) data.teamLeaderId = body.teamLeaderId;
    if (body.projectManagerId !== undefined) data.projectManagerId = body.projectManagerId;
    if (body.assistantPmId !== undefined) data.assistantPmId = body.assistantPmId;
    if (body.memberIds !== undefined) data.memberIds = body.memberIds;

    const updated = await teamRepository.update(id, data);

    recordActivity(actor, {
      action: 'TEAM_UPDATED',
      entityType: 'team',
      entityId: updated.id,
      entityTitle: updated.name,
    });

    return updated;
  },

  async delete(id: string, actor: AuthenticatedUser): Promise<void> {
    const existing = await teamRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Team with id "${id}" not found`);
    }

    await teamRepository.delete(id);

    recordActivity(actor, {
      action: 'TEAM_DELETED',
      entityType: 'team',
      entityId: id,
      entityTitle: existing.name,
    });
  },

  async addMember(teamId: string, body: AddTeamMemberBody, actor: AuthenticatedUser): Promise<Team> {
    const existing = await teamRepository.findById(teamId);
    if (!existing) {
      throw ApiError.notFound(`Team with id "${teamId}" not found`);
    }

    const updated = await teamRepository.addMember(teamId, body.userId, body.role);

    recordActivity(actor, {
      action: 'TEAM_MEMBER_ADDED',
      entityType: 'team',
      entityId: teamId,
      entityTitle: existing.name,
      metadata: { userId: body.userId, role: body.role || 'MEMBER' },
    });

    return updated;
  },

  async removeMember(teamId: string, userId: string, actor: AuthenticatedUser): Promise<Team> {
    const existing = await teamRepository.findById(teamId);
    if (!existing) {
      throw ApiError.notFound(`Team with id "${teamId}" not found`);
    }

    const updated = await teamRepository.removeMember(teamId, userId);

    recordActivity(actor, {
      action: 'TEAM_MEMBER_REMOVED',
      entityType: 'team',
      entityId: teamId,
      entityTitle: existing.name,
      metadata: { userId },
    });

    return updated;
  },
};
