import type { Prisma, Team, TeamMemberRole, TeamStatus } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface ListTeamsFilters {
  q?: string;
  status?: TeamStatus;
  organizationId?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedTeams {
  items: Team[];
  total: number;
}

function buildWhere(filters: ListTeamsFilters): Prisma.TeamWhereInput {
  const where: Prisma.TeamWhereInput = {};

  if (filters.organizationId) where.organizationId = filters.organizationId;
  if (filters.status) where.status = filters.status;

  if (filters.q) {
    const search = filters.q;
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
}

export const teamRepository = {
  findById(id: string): Promise<Team | null> {
    return prisma.team.findUnique({
      where: { id },
      include: { memberships: true },
    });
  },

  findByName(name: string, organizationId?: string): Promise<Team | null> {
    return prisma.team.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(organizationId ? { organizationId } : {}),
      },
    });
  },

  create(data: Prisma.TeamCreateInput): Promise<Team> {
    return prisma.team.create({
      data,
    });
  },

  update(id: string, data: Prisma.TeamUpdateInput): Promise<Team> {
    return prisma.team.update({
      where: { id },
      data,
    });
  },

  delete(id: string): Promise<Team> {
    return prisma.team.delete({
      where: { id },
    });
  },

  async findMany(filters: ListTeamsFilters): Promise<PaginatedTeams> {
    const where = buildWhere(filters);
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 50));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.team.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
        include: { memberships: true },
      }),
      prisma.team.count({ where }),
    ]);

    return { items, total };
  },

  async addMember(teamId: string, userId: string, role: TeamMemberRole = 'MEMBER'): Promise<Team> {
    await prisma.teamMembership.upsert({
      where: {
        teamId_userId: { teamId, userId },
      },
      create: {
        teamId,
        userId,
        role,
      },
      update: {
        role,
      },
    });

    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (team && !team.memberIds.includes(userId)) {
      return prisma.team.update({
        where: { id: teamId },
        data: {
          memberIds: [...team.memberIds, userId],
        },
        include: { memberships: true },
      });
    }

    return (await this.findById(teamId))!;
  },

  async removeMember(teamId: string, userId: string): Promise<Team> {
    await prisma.teamMembership.deleteMany({
      where: { teamId, userId },
    });

    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (team) {
      return prisma.team.update({
        where: { id: teamId },
        data: {
          memberIds: team.memberIds.filter((id) => id !== userId),
        },
        include: { memberships: true },
      });
    }

    return (await this.findById(teamId))!;
  },

  count(): Promise<number> {
    return prisma.team.count();
  },
};
